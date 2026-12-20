#!/usr/bin/env node
// Static checker for Quake3JS: Quake3.js and the script of Quake3.htm must
// be pure ES5. Adapted from the check.js of the user's DOOM port.
//
// Usage: node tools/check.js [--section name.js ...] [--load]
//
//  1. Reads the <script src> list from Quake3.htm (today only Quake3.js).
//     Quake3.js keeps its code inside one function (see its top): the file
//     must be comments, "use strict", and that function called, nothing
//     else ("WRAPPER"). The checks below look at the code inside, as if
//     it was the whole script.
//  2. Parses every script as ES5 (acorn, ecmaVersion 5), and the inline
//     scripts of Quake3.htm too (with the checks of 7).
//  3. The code has four scopes: the engine (the top level of the function)
//     and the three game modules (the bodies of Q3_Module_qagame,
//     Q3_Module_cgame and Q3_Module_ui). Reports the names declared more
//     than once at the top level of a scope ("DUPLICATE").
//  4. Reports free identifiers that are not declared anywhere: not in
//     their scope, not in the engine (which the modules see), and not a
//     built-in of the browser ("UNDECLARED").
//  5. Reports code that runs while a scope is made and uses a variable
//     declared further down in that scope ("USED BEFORE ITS SECTION"): it
//     would still be undefined. The engine is made while the script loads,
//     a module when VM_Create calls its factory. Functions can be used
//     before their declaration: the whole scope is one function, where
//     they are all hoisted.
//  6. Reports any use of a browser storage API (localStorage,
//     sessionStorage, indexedDB, document.cookie, openDatabase): the port
//     must not remember anything between visits.
//  7. Reports the parts of the standard library that came after ES5
//     (Math.imul, Object.assign, [].fill, "".includes, a Promise's then,
//     regular expression flags other than g, i and m...). The syntax check
//     does not see them. The one exception is Sys_WhenDone (sys_main.js),
//     the only place that answers the Promises of browser functions.
//     The methods that typed arrays only got in ES2015 (slice, fill,
//     indexOf...) can not be told from those of arrays by name: --load
//     runs the code without them instead.
//  8. Code kept in strings for the browser to run as a script (a variable
//     whose name ends in _SOURCE; there is none today) is parsed as ES5
//     and checked as in 7.
//  9. With --load: runs the scripts inside a vm context that only has the
//     ES5 library (es5only.js), to catch errors in the code that runs at
//     load time; then runs Quake3.js as it is (with its function), which
//     must give the page the four functions of sys_main.js (EXPORTS:
//     embedQuake3, requestEmulatorFullscreenQuake3, toggleSoundQuake3,
//     downloadProfileFileQuake3) and nothing else ("LEAK").
//
// Quake3.js is made of sections, one per file of the C source, each
// starting with a line "//### qcommon/common.js ###...", and the modules
// after a line "//### module qagame ###...". Problems are reported with
// the section name (and its module, for the sections that every module
// has, like "game/bg_misc.js (cgame)") and the line in Quake3.js.
// --section name.js only reports the problems of that section.
//
// A line after a bare comment "// eslint-disable-next-line" (with no rule
// named) is not checked, as for ESLint: that is how a false positive is
// marked (a C struct field called keys, the repeat of a KeyboardEvent...).
// One that names rules ("no-unused-vars", "no-shadow") is for ESLint only:
// its line is still checked.
//
// acorn is installed with "npm install" inside tools/.
"use strict"
var fs = require("fs")
var path = require("path")
var vm = require("vm")
var acorn = require("acorn")
var es5only = require("./es5only.js")

// the two lines of the function that holds the code of Quake3.js
var OPEN = ";(function () {"
var CLOSE = "})()"
// the factories of the game modules: Q3_Module_qagame...
var MODULE_PREFIX = "Q3_Module_"
// what Quake3.js gives to the page (sys_main.js)
var EXPORTS = [
  "embedQuake3",
  "requestEmulatorFullscreenQuake3",
  "toggleSoundQuake3",
  "downloadProfileFileQuake3",
]
// the only function that may call the then of a Promise
var PROMISE_PLACE = "Sys_WhenDone"

var args = process.argv.slice(2)
var project = path.resolve(__dirname, "..")
var onlySections = []
var doLoad = false
for (var i = 0; i < args.length; i++) {
  if (args[i] === "--project") {
    i = i + 1
    project = args[i]
  } else if (args[i] === "--section" || args[i] === "--file") {
    i = i + 1
    onlySections.push(args[i])
  } else if (args[i] === "--load") {
    doLoad = true
  }
}

var html = fs.readFileSync(path.join(project, "Quake3.htm"), "utf8")

// The src of the <script> elements of Quake3.htm, in order.
var order = []
html.replace(/<script[^>]*\bsrc="([^"]+)"[^>]*>/g, function (_m, src) {
  order.push(src)
})

var BUILTINS = (
  "undefined NaN Infinity Object Function Array String Number Boolean Math Date RegExp Error " +
  "TypeError RangeError ReferenceError SyntaxError EvalError URIError JSON parseInt parseFloat isNaN isFinite " +
  "encodeURIComponent decodeURIComponent encodeURI decodeURI escape unescape eval arguments " +
  "Int8Array Uint8Array Uint8ClampedArray Int16Array Uint16Array Int32Array Uint32Array Float32Array Float64Array " +
  "ArrayBuffer DataView window document navigator location console setTimeout clearTimeout setInterval " +
  "clearInterval requestAnimationFrame cancelAnimationFrame performance AudioContext " +
  "webkitAudioContext Image ImageData FileReader Blob URL alert confirm screen KeyboardEvent MouseEvent " +
  "atob btoa XMLHttpRequest HTMLCanvasElement Event"
).split(/\s+/)
var builtinSet = Object.create(null)
BUILTINS.forEach(function (n) {
  builtinSet[n] = true
})

// The code inside the function of all the code: its two lines blanked, so
// that the line numbers stay those of the file.
function unwrap(code, name) {
  var lines = code.split("\n")
  var open = lines.indexOf(OPEN)
  var close = lines.lastIndexOf(CLOSE)
  if (open < 0 || close <= open) {
    throw new Error(
      name +
        ': the lines "' +
        OPEN +
        '" and "' +
        CLOSE +
        '" of the function that holds the code were not found'
    )
  }
  lines[open] = ""
  lines[close] = ""
  return lines.join("\n")
}

// ---------------------------------------------------------------- parse
var files = []
var problems = 0
order.forEach(function (src) {
  var full = path.join(project, src)
  var raw
  var code
  var f
  var moduleName = ""
  if (!fs.existsSync(full)) {
    // eslint-disable-next-line
    console.log("MISSING " + src + " (listed in Quake3.htm)")
    problems = problems + 1
    return
  }
  raw = fs.readFileSync(full, "utf8")
  code = raw
  try {
    code = unwrap(raw, src)
  } catch (e) {
    // eslint-disable-next-line
    console.log("WRAPPER " + src + ": " + e.message)
    problems = problems + 1
  }
  f = {
    src: src,
    raw: raw,
    code: code,
    lines: code.split("\n"),
    ast: null,
    sections: [],
  }
  f.lines.forEach(function (line, k) {
    var mm = /^\s*\/\/### module (\S+) #+$/.exec(line)
    var m = /^\s*\/\/### (\S+\.js) #+$/.exec(line)
    if (mm) {
      moduleName = mm[1]
      f.sections.push({ line: k + 1, name: "module " + moduleName, glue: true })
    } else if (m) {
      f.sections.push({
        line: k + 1,
        name: moduleName ? m[1] + " (" + moduleName + ")" : m[1],
      })
    }
  })
  try {
    f.ast = acorn.parse(code, {
      ecmaVersion: 5,
      sourceType: "script",
      locations: true,
    })
  } catch (e) {
    // eslint-disable-next-line
    console.log(
      "SYNTAX (ES5) " + where(f, e.loc ? e.loc.line : 0) + ": " + e.message
    )
    problems = problems + 1
  }
  if (f.ast && code !== raw) {
    checkWrapper(f)
  }
  files.push(f)
})

// The file as it is: "use strict", then ";(function () { ... })()" and
// nothing else (comments may come anywhere). Without a semicolon of its
// own (Prettier with semi: false), "use strict" ends at the ";" that
// starts the line of the function; with one, that ";" is an empty
// statement.
function checkWrapper(f) {
  var ast = acorn.parse(f.raw, {
    ecmaVersion: 5,
    sourceType: "script",
    locations: true,
  })
  var b = ast.body
  var call
  if (b.length === 3 && b[1].type === "EmptyStatement") {
    b = [b[0], b[2]]
  }
  call =
    b.length === 2 && b[1].type === "ExpressionStatement" ? b[1].expression : null
  if (
    !(
      b.length === 2 &&
      b[0].type === "ExpressionStatement" &&
      b[0].expression.type === "Literal" &&
      b[0].expression.value === "use strict" &&
      call &&
      call.type === "CallExpression" &&
      call.arguments.length === 0 &&
      call.callee.type === "FunctionExpression" &&
      call.callee.params.length === 0
    )
  ) {
    // eslint-disable-next-line
    console.log(
      "WRAPPER " +
        f.src +
        ': the file must be "use strict" and then ' +
        OPEN +
        " ... " +
        CLOSE +
        ", nothing else"
    )
    problems = problems + 1
  }
}

// The section of a line ("qcommon/common.js"), or the script name if it
// has none.
function sectionOf(f, line) {
  var name = f.src
  for (var k = 0; k < f.sections.length && f.sections[k].line <= line; k++) {
    name = f.sections[k].name
  }
  return name
}
function where(f, line) {
  var s = sectionOf(f, line)
  return (s === f.src ? "" : s + ", ") + f.src + ":" + line
}
// A line after a bare "// eslint-disable-next-line" (a false positive, see
// the top); lines counts from 0, line from 1.
function ignored(lines, line) {
  var prev = lines[line - 2]
  return prev !== undefined && /^\s*\/\/ eslint-disable-next-line\s*$/.test(prev)
}
function selected(section) {
  var name = section.split(" (")[0]
  return (
    onlySections.length === 0 ||
    onlySections.some(function (o) {
      return name.slice(-o.length) === o
    })
  )
}

// ---------------------------------------------------------------- scopes
// The engine and one scope per game module. A module's statements are the
// body of its factory; the engine's are the top level, where the factories
// are declarations like the others.
function scopesOf(f) {
  var engine = { name: "engine", body: [], declared: null }
  var list = [engine]
  f.ast.body.forEach(function (st) {
    engine.body.push(st)
    if (
      st.type === "FunctionDeclaration" &&
      st.id.name.indexOf(MODULE_PREFIX) === 0
    ) {
      list.push({
        name: st.id.name.slice(MODULE_PREFIX.length),
        body: st.body.body,
        declared: null,
      })
    }
  })
  list.forEach(function (scope) {
    scope.declared = declarationsOf(f, scope.body)
  })
  return list
}

function isFactory(st) {
  return st.type === "FunctionDeclaration" && st.id.name.indexOf(MODULE_PREFIX) === 0
}

// ---------------------------------------------------------------- top level declarations
function declarationsOf(f, body) {
  var declared = Object.create(null) // name -> [{ line, section, isFunction }]
  body.forEach(function (st) {
    var names = []
    var isFunction = st.type === "FunctionDeclaration"
    if (isFunction) {
      names.push(st.id.name)
    } else if (st.type === "VariableDeclaration") {
      st.declarations.forEach(function (d) {
        names.push(d.id.name)
      })
    }
    names.forEach(function (n) {
      var line = st.loc.start.line
      ;(declared[n] = declared[n] || []).push({
        line: line,
        section: sectionOf(f, line),
        isFunction: isFunction,
      })
    })
  })
  return declared
}

function checkDuplicates(f, scope) {
  Object.keys(scope.declared).forEach(function (n) {
    var d = scope.declared[n].filter(function (x) {
      return !ignored(f.lines, x.line)
    })
    if (
      d.length > 1 &&
      d.some(function (x) {
        return selected(x.section)
      })
    ) {
      // eslint-disable-next-line
      console.log(
        "DUPLICATE in the " +
          (scope.name === "engine" ? "engine" : "module " + scope.name) +
          " '" +
          n +
          "' declared in: " +
          d
            .map(function (x) {
              return where(f, x.line)
            })
            .join("; ")
      )
      problems = problems + 1
    }
  })
}

function collectFunctionScope(fnNode) {
  var names = Object.create(null)
  if (fnNode.params) {
    fnNode.params.forEach(function (p) {
      names[p.name] = true
    })
  }
  if (fnNode.type === "FunctionExpression" && fnNode.id) {
    names[fnNode.id.name] = true
  }
  names.arguments = true
  ;(function walk(node) {
    if (!node || typeof node.type !== "string") {
      return
    }
    if (node.type === "VariableDeclaration") {
      node.declarations.forEach(function (d) {
        names[d.id.name] = true
      })
    }
    if (node.type === "FunctionDeclaration") {
      names[node.id.name] = true
      return
    }
    if (node.type === "FunctionExpression") {
      return
    }
    for (var k in node) {
      if (k === "loc" || k === "start" || k === "end") {
        continue
      }
      var v = node[k]
      if (Array.isArray(v)) {
        v.forEach(function (c) {
          if (c && typeof c.type === "string") {
            walk(c)
          }
        })
      } else if (v && typeof v.type === "string") {
        walk(v)
      }
    }
  })(fnNode.body)
  return names
}

// Calls found(identifierNode, scopes, makeTime) for every identifier of
// the statements of a scope that is a variable reference. makeTime is true
// for code that runs while the scope is made: outside of function
// declarations (function expressions at its top level are counted as
// make time code: they are mostly called right away). The factories of the
// modules are scopes of their own: the engine's walk skips them.
function walkIdentifiers(statements, found) {
  function visit(node, scopes, parent, key, makeTime) {
    if (!node || typeof node.type !== "string") {
      return
    }
    switch (node.type) {
      case "FunctionDeclaration":
      case "FunctionExpression":
        // (a function given to a constructor is kept, not called)
        visit(
          node.body,
          scopes.concat([collectFunctionScope(node)]),
          node,
          "body",
          makeTime &&
            node.type === "FunctionExpression" &&
            !(parent && parent.type === "NewExpression" && key === "arguments")
        )
        return
      case "CatchClause":
        var cs = Object.create(null)
        cs[node.param.name] = true
        visit(node.body, scopes.concat([cs]), node, "body", makeTime)
        return
      case "Identifier":
        if (
          parent &&
          parent.type === "MemberExpression" &&
          key === "property" &&
          !parent.computed
        ) {
          return
        }
        if (parent && parent.type === "Property" && key === "key") {
          return
        }
        if (
          parent &&
          (parent.type === "LabeledStatement" ||
            parent.type === "BreakStatement" ||
            parent.type === "ContinueStatement")
        ) {
          return
        }
        found(node, scopes, makeTime)
        return
    }
    for (var k in node) {
      if (k === "loc" || k === "start" || k === "end") {
        continue
      }
      var v = node[k]
      if (Array.isArray(v)) {
        v.forEach(function (c) {
          if (c && typeof c.type === "string") {
            visit(c, scopes, node, k, makeTime)
          }
        })
      } else if (v && typeof v.type === "string") {
        visit(v, scopes, node, k, makeTime)
      }
    }
  }
  statements.forEach(function (st) {
    if (!isFactory(st)) {
      visit(st, [Object.create(null)], null, null, true)
    }
  })
}

function isLocal(name, scopes) {
  for (var s = scopes.length - 1; s >= 1; s--) {
    if (scopes[s][name]) {
      return true
    }
  }
  return false
}

// ---------------------------------------------------------------- undeclared names, make order
files.forEach(function (f) {
  if (!f.ast) {
    return
  }
  var scopes = scopesOf(f)
  var engine = scopes[0]
  scopes.forEach(function (scope) {
    var undeclared = Object.create(null) // section -> name -> [lines]
    var early = []

    checkDuplicates(f, scope)

    walkIdentifiers(scope.body, function (node, inner, makeTime) {
      var name = node.name
      var line = node.loc.start.line
      var section = sectionOf(f, line)
      var d
      var u
      if (isLocal(name, inner) || builtinSet[name] || ignored(f.lines, line)) {
        return
      }
      if (scope.declared[name]) {
        if (makeTime && selected(section)) {
          d = scope.declared[name][0]
          if (d.line > line && !d.isFunction) {
            early.push(
              name +
                " used at " +
                where(f, line) +
                ", declared later at " +
                where(f, d.line)
            )
          }
        }
        return
      }
      // a module sees the whole engine, which is ready before VM_Create
      if (scope !== engine && engine.declared[name]) {
        return
      }
      u = undeclared[section] = undeclared[section] || Object.create(null)
      ;(u[name] = u[name] || []).push(line)
    })

    Object.keys(undeclared).forEach(function (section) {
      var list
      if (!selected(section)) {
        return
      }
      list = Object.keys(undeclared[section]).map(function (n) {
        var lines = undeclared[section][n]
        return (
          n +
          " (" +
          f.src +
          " line " +
          lines.slice(0, 3).join(",") +
          (lines.length > 3 ? ",..." : "") +
          ")"
        )
      })
      // eslint-disable-next-line
      console.log(
        "UNDECLARED in " +
          section +
          " (typo or missing helper?):\n    " +
          list.join("\n    ")
      )
      problems = problems + list.length
    })

    if (early.length) {
      // eslint-disable-next-line
      console.log(
        "USED BEFORE ITS SECTION (in the " +
          (scope.name === "engine" ? "engine" : "module " + scope.name) +
          "):\n    " +
          early.join("\n    ")
      )
      problems = problems + early.length
    }
  })
})

// ---------------------------------------------------------------- storage
// The port keeps nothing between visits: no browser storage at all.
var STORAGE = {
  localStorage: true,
  sessionStorage: true,
  indexedDB: true,
  cookie: true,
  openDatabase: true,
}
files.forEach(function (f) {
  if (!f.ast) {
    return
  }
  var tokens = acorn.tokenizer(f.code, { ecmaVersion: 5, locations: true })
  for (
    var tok = tokens.getToken();
    tok.type !== acorn.tokTypes.eof;
    tok = tokens.getToken()
  ) {
    if (
      tok.type === acorn.tokTypes.name &&
      STORAGE[tok.value] === true &&
      selected(sectionOf(f, tok.loc.start.line)) &&
      !ignored(f.lines, tok.loc.start.line)
    ) {
      // eslint-disable-next-line
      console.log(
        "STORAGE API '" +
          tok.value +
          "' at " +
          where(f, tok.loc.start.line) +
          " (the port must not remember anything)"
      )
      problems = problems + 1
    }
  }
})

// ---------------------------------------------------------------- ES5 library
// What ES5.1 has: the static members of its built-in objects. Anything
// else on these objects came later.
var ES5_STATICS = {
  Object:
    "prototype create defineProperty defineProperties getPrototypeOf getOwnPropertyDescriptor " +
    "getOwnPropertyNames keys freeze isFrozen seal isSealed preventExtensions isExtensible",
  Array: "prototype isArray",
  String: "prototype fromCharCode",
  Number: "prototype MAX_VALUE MIN_VALUE NaN NEGATIVE_INFINITY POSITIVE_INFINITY",
  Math:
    "E LN10 LN2 LOG2E LOG10E PI SQRT1_2 SQRT2 abs acos asin atan atan2 ceil cos exp floor log max min " +
    "pow random round sin sqrt tan",
  Date: "prototype now parse UTC",
  JSON: "parse stringify",
  Function: "prototype",
  RegExp: "prototype",
}
// Globals that came after ES5 (the UNDECLARED check finds them too, but
// not in code kept in strings).
var NEW_GLOBALS = {}
;(
  "Map Set WeakMap WeakSet Promise Symbol Reflect Proxy globalThis BigInt BigInt64Array BigUint64Array " +
  "Atomics SharedArrayBuffer WeakRef FinalizationRegistry AggregateError Iterator queueMicrotask structuredClone"
)
  .split(" ")
  .forEach(function (n) {
    NEW_GLOBALS[n] = true
  })
// Methods that no built-in object has in ES5.
var NEW_METHODS = {}
;(
  "fill find findIndex findLast findLastIndex copyWithin includes entries values flat flatMap at " +
  "startsWith endsWith repeat padStart padEnd codePointAt normalize trimStart trimEnd trimLeft trimRight " +
  "matchAll replaceAll then catch finally toSorted toReversed toSpliced with"
)
  .split(" ")
  .forEach(function (n) {
    NEW_METHODS[n] = true
  })

// Walks a tree and calls report(line, text) for each later library use.
function checkLibrary(ast, code, report) {
  function visit(node, parent, fname) {
    var k
    var v
    var j
    var prop
    var obj
    if (!node || typeof node.type !== "string") {
      return
    }
    if (node.type === "FunctionDeclaration") {
      fname = node.id.name
    }
    if (
      node.type === "Identifier" &&
      NEW_GLOBALS[node.name] === true &&
      !(
        parent &&
        parent.type === "MemberExpression" &&
        parent.property === node &&
        !parent.computed
      ) &&
      !(parent && parent.type === "Property" && parent.key === node)
    ) {
      report(node.loc.start.line, node.name + " (after ES5)")
    }
    if (node.type === "MemberExpression" && !node.computed) {
      prop = node.property.name
      obj = node.object
      if (
        obj.type === "Identifier" &&
        ES5_STATICS[obj.name] !== undefined &&
        (" " + ES5_STATICS[obj.name] + " ").indexOf(" " + prop + " ") < 0
      ) {
        report(node.loc.start.line, obj.name + "." + prop + " (after ES5)")
      } else if (
        (NEW_METHODS[prop] === true ||
          (prop === "keys" &&
            !(obj.type === "Identifier" && obj.name === "Object"))) &&
        !(prop === "then" && fname === PROMISE_PLACE)
      ) {
        report(
          node.loc.start.line,
          "." +
            prop +
            " on " +
            code.slice(obj.start, obj.end).split("\n")[0] +
            (prop === "then"
              ? " (Promises only in " + PROMISE_PLACE + ")"
              : " (after ES5)")
        )
      }
    }
    if (node.type === "Literal" && node.regex && /[^gim]/.test(node.regex.flags)) {
      report(
        node.loc.start.line,
        "regular expression flag after ES5: /" +
          node.regex.pattern +
          "/" +
          node.regex.flags
      )
    }
    for (k in node) {
      if (k === "loc") {
        continue
      }
      v = node[k]
      if (Array.isArray(v)) {
        for (j = 0; j < v.length; j++) {
          visit(v[j], node, fname)
        }
      } else if (v && typeof v.type === "string") {
        visit(v, node, fname)
      }
    }
  }
  visit(ast, null, null)
}

// The text of a string built from literals, names (kept as the name) and
// [...].join(...), without running anything.
function staticString(node) {
  if (node.type === "Literal") {
    return String(node.value)
  }
  if (node.type === "Identifier") {
    return node.name
  }
  if (node.type === "BinaryExpression" && node.operator === "+") {
    return staticString(node.left) + staticString(node.right)
  }
  if (
    node.type === "CallExpression" &&
    node.callee.type === "MemberExpression" &&
    node.callee.property.name === "join" &&
    node.callee.object.type === "ArrayExpression"
  ) {
    return node.callee.object.elements
      .map(staticString)
      .join(node.arguments.length ? staticString(node.arguments[0]) : ",")
  }
  throw new Error("can not read it without running it (" + node.type + ")")
}

// The variable declarations of a tree, at any depth (the modules keep
// theirs inside their factories).
function eachVariable(ast, found) {
  ;(function visit(node) {
    var k
    var v
    if (!node || typeof node.type !== "string") {
      return
    }
    if (node.type === "VariableDeclarator") {
      found(node)
    }
    for (k in node) {
      if (k === "loc") {
        continue
      }
      v = node[k]
      if (Array.isArray(v)) {
        v.forEach(visit)
      } else if (v && typeof v.type === "string") {
        visit(v)
      }
    }
  })(ast)
}

files.forEach(function (f) {
  if (!f.ast) {
    return
  }
  checkLibrary(f.ast, f.code, function (line, text) {
    if (!selected(sectionOf(f, line)) || ignored(f.lines, line)) {
      return
    }
    // eslint-disable-next-line
    console.log("NOT ES5 at " + where(f, line) + ": " + text)
    problems = problems + 1
  })
  // code kept in strings
  eachVariable(f.ast, function (d) {
    var line = d.loc.start.line
    var text
    var ast
    if (!/_SOURCE$/.test(d.id.name) || !d.init || !selected(sectionOf(f, line))) {
      return
    }
    try {
      text = staticString(d.init)
      ast = acorn.parse(text, {
        ecmaVersion: 5,
        sourceType: "script",
        locations: true,
      })
    } catch (e) {
      // eslint-disable-next-line
      console.log(
        "NOT ES5 in " + d.id.name + " (" + where(f, line) + "): " + e.message
      )
      problems = problems + 1
      return
    }
    checkLibrary(ast, text, function (l, msg) {
      // eslint-disable-next-line
      console.log(
        "NOT ES5 in " +
          d.id.name +
          ", its line " +
          l +
          " (" +
          where(f, line) +
          "): " +
          msg
      )
      problems = problems + 1
    })
  })
})

// ---------------------------------------------------------------- the page
// The inline scripts of Quake3.htm (the one that calls embedQuake3) must
// be ES5 too.
;(function () {
  var re = /<script>([\s\S]*?)<\/script>/g
  var m
  var ast
  var text
  var line0
  while ((m = re.exec(html)) !== null) {
    text = m[1]
    line0 = html.slice(0, m.index).split("\n").length - 1
    try {
      ast = acorn.parse(text, {
        ecmaVersion: 5,
        sourceType: "script",
        locations: true,
      })
    } catch (e) {
      // eslint-disable-next-line
      console.log(
        "SYNTAX (ES5) Quake3.htm:" +
          (line0 + (e.loc ? e.loc.line : 0)) +
          ": " +
          e.message
      )
      problems = problems + 1
      continue
    }
    checkLibrary(ast, text, function (line, msg) {
      if (ignored(text.split("\n"), line)) {
        return
      }
      // eslint-disable-next-line
      console.log("NOT ES5 at Quake3.htm:" + (line0 + line) + ": " + msg)
      problems = problems + 1
    })
  }
})()

// ---------------------------------------------------------------- run
// A vm context with only the ES5 library (es5only.js), as a browser of
// that time would give.
function es5Context() {
  var ctx = {
    console: {
      log: function () {},
      warn: function () {},
      error: function () {},
    },
    window: null,
    performance: {
      now: function () {
        return Date.now()
      },
    },
    setTimeout: setTimeout,
    clearTimeout: clearTimeout,
  }
  ctx.window = ctx
  vm.createContext(ctx)
  vm.runInContext(es5only.source, ctx)
  return ctx
}

if (doLoad) {
  var ctx = es5Context()
  var loadOk = true
  files.forEach(function (f) {
    if (!loadOk) {
      return
    }
    try {
      vm.runInContext(f.code, ctx, { filename: f.src })
    } catch (e) {
      var stack = e && e.stack ? String(e.stack) : String(e)
      var m = new RegExp(f.src.replace(/\./g, "\\.") + ":(\\d+)").exec(stack)
      // eslint-disable-next-line
      console.log(
        "LOAD ERROR" +
          (m ? " in " + where(f, Number(m[1])) : "") +
          ": " +
          stack.split("\n").slice(0, 3).join(" | ")
      )
      problems = problems + 1
      loadOk = false
    }
  })
  if (loadOk) {
    // eslint-disable-next-line
    console.log(
      "load: " +
        files
          .map(function (f) {
            return f.src
          })
          .join(", ") +
        " ran its load time code with the ES5 library only, without errors"
    )
  }

  // As the page runs it: with its function, only EXPORTS reach the page.
  files.forEach(function (f) {
    var wctx
    var before
    var added
    var leak
    var missing
    if (f.raw === f.code) {
      return
    }
    wctx = es5Context()
    before = Object.getOwnPropertyNames(wctx)
    try {
      vm.runInContext(f.raw, wctx, { filename: f.src })
    } catch (e) {
      // eslint-disable-next-line
      console.log(
        "LOAD ERROR in " +
          f.src +
          " as it is: " +
          String((e && e.stack) || e).split("\n")[0]
      )
      problems = problems + 1
      return
    }
    added = Object.getOwnPropertyNames(wctx).filter(function (n) {
      return before.indexOf(n) < 0
    })
    leak = added.filter(function (n) {
      return EXPORTS.indexOf(n) < 0
    })
    missing = EXPORTS.filter(function (n) {
      return typeof wctx[n] !== "function"
    })
    if (leak.length || missing.length) {
      // eslint-disable-next-line
      console.log(
        "LEAK " +
          f.src +
          ": gives the page " +
          JSON.stringify(added) +
          " (it must give only " +
          EXPORTS.join(", ") +
          ")"
      )
      problems = problems + 1
    } else {
      // eslint-disable-next-line
      console.log(
        "load: " + f.src + " as it is gives the page only " + added.join(", ")
      )
    }
  })
}

var nsections = files.reduce(function (t, f) {
  return (
    t +
    Math.max(
      1,
      f.sections.filter(function (s) {
        return !s.glue
      }).length
    )
  )
}, 0)
// eslint-disable-next-line
console.log(
  (problems ? problems + " problem(s)" : "no problems") +
    " in " +
    nsections +
    " sections"
)
process.exit(problems ? 1 : 0)
