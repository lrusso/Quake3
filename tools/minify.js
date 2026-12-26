#!/usr/bin/env node
// Makes Quake3.min.js, the script that Quake3.htm loads, from Quake3.js.
//
// Usage: node tools/minify.js (from any folder)
//
// It runs Terser, at the version that tools/package.json gives
// (devDependencies), through npx. npx keeps it in its own cache (~/.npm/_npx),
// out of the project: a node_modules folder in the project would be read by
// tools/prettier.js and tools/eslint.js, which read every file under the folder
// they run in. The first run downloads Terser; later runs work offline.
//
// The options keep the code as it is in Quake3.js, so that the minified script
// runs as Quake3.js does:
//   - reduce_funcs=false: Terser's compressor inlines a function called from
//     one place as a function expression at that place, which makes a new
//     closure at each call.
//   - ascii_only: Terser writes the \u escapes of the strings as the
//     characters themselves, and one character above U+00FF makes Chrome keep
//     the whole text of the script as two bytes a character.
//   - wrap_func_args=false: Terser puts a function given as an argument in
//     parentheses, which makes V8 compile it at once, before it is called.
"use strict"
var childProcess = require("child_process")
var fs = require("fs")
var path = require("path")

var ROOT = path.join(__dirname, "..")
var SOURCE = path.join(ROOT, "Quake3.js")
var OUTPUT = path.join(ROOT, "Quake3.min.js")
var TERSER_OPTIONS = [
  "--compress",
  "reduce_funcs=false",
  "--mangle",
  "--format",
  "ascii_only=true,wrap_func_args=false",
]

// The license asks for it: Terser takes out all the comments.
var NOTICE =
  "/* Quake3: ioquake3 (https://github.com/ioquake/ioq3) in JavaScript. " +
  "Copyright (C) 1999-2005 Id Software, Inc. GPL 2.0 or later: see LICENSE.TXT " +
  "and LICENSE-OTHERS.TXT. */\n"

function megabytes(bytes) {
  return (bytes / 1048576).toFixed(2) + " MB"
}

function main() {
  var tools = JSON.parse(
    fs.readFileSync(path.join(__dirname, "package.json"), "utf8")
  )
  var version = tools.devDependencies.terser
  var npx = process.platform === "win32" ? "npx.cmd" : "npx"
  var args = ["--yes", "--package=terser@" + version, "--", "terser", SOURCE]
  var result
  var text
  var i

  args = args.concat(TERSER_OPTIONS, ["--output", OUTPUT])

  // eslint-disable-next-line
  console.log("terser@" + version + " " + TERSER_OPTIONS.join(" "))
  result = childProcess.spawnSync(npx, args, { stdio: "inherit" })
  if (result.error) {
    throw result.error
  }
  if (result.status !== 0) {
    process.exit(result.status || 1)
  }

  text = NOTICE + fs.readFileSync(OUTPUT, "utf8")
  fs.writeFileSync(OUTPUT, text)
  for (i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) > 127) {
      throw new Error("Quake3.min.js has a character that is not ASCII")
    }
  }
  // eslint-disable-next-line
  console.log(
    "Quake3.js " +
      megabytes(fs.statSync(SOURCE).size) +
      " -> Quake3.min.js " +
      megabytes(text.length)
  )
}

main()
