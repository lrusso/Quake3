// Removes from a JavaScript global object (a window, or a vm context)
// everything that ES5.1 does not have: later globals (Map, Promise,
// Reflect...), statics (Math.imul, Object.assign, Array.from...) and
// methods ([].fill, "".includes...). Typed arrays stay, with what the
// Khronos typed array spec gave them (set and subarray), as the project
// rules allow.
//
// Symbol keyed properties are left alone (the engine uses them itself),
// and so are RegExp and Date.
//
// Used by check.js --load (in its vm context, before Quake3.js runs), so
// that a use of the later library fails there as it would in a browser
// that only has ES5. Copied from the tools of the user's DOOM port.
"use strict"

function stripToES5(global) {
  function keepOnly(obj, names) {
    var allowed = {}
    names.split(" ").forEach(function (n) {
      allowed[n] = true
    })
    Object.getOwnPropertyNames(obj).forEach(function (n) {
      if (!allowed[n] && Object.getOwnPropertyDescriptor(obj, n).configurable) {
        delete obj[n]
      }
    })
  }
  ;(
    "Map Set WeakMap WeakSet Promise Symbol Reflect Proxy BigInt BigInt64Array BigUint64Array " +
    "Atomics SharedArrayBuffer WeakRef FinalizationRegistry AggregateError Iterator globalThis " +
    "Intl WebAssembly queueMicrotask structuredClone"
  )
    .split(" ")
    .forEach(function (n) {
      delete global[n]
    })
  var statics = "length name prototype "
  keepOnly(
    Object,
    statics +
      "create defineProperty defineProperties getPrototypeOf getOwnPropertyDescriptor " +
      "getOwnPropertyNames keys freeze isFrozen seal isSealed preventExtensions isExtensible"
  )
  keepOnly(
    Object.prototype,
    "constructor toString toLocaleString valueOf hasOwnProperty isPrototypeOf propertyIsEnumerable"
  )
  keepOnly(
    Function.prototype,
    "length name constructor apply bind call toString arguments caller"
  )
  keepOnly(Array, statics + "isArray")
  keepOnly(
    Array.prototype,
    "length constructor toString toLocaleString concat join pop push reverse shift slice " +
      "sort splice unshift indexOf lastIndexOf every some forEach map filter reduce reduceRight"
  )
  keepOnly(String, statics + "fromCharCode")
  keepOnly(
    String.prototype,
    "length constructor toString valueOf charAt charCodeAt concat indexOf lastIndexOf " +
      "localeCompare match replace search slice split substring substr toLowerCase toLocaleLowerCase " +
      "toUpperCase toLocaleUpperCase trim"
  )
  keepOnly(
    Number,
    statics + "MAX_VALUE MIN_VALUE NaN NEGATIVE_INFINITY POSITIVE_INFINITY"
  )
  keepOnly(
    Number.prototype,
    "constructor toString toLocaleString valueOf toFixed toExponential toPrecision"
  )
  keepOnly(
    Math,
    "E LN10 LN2 LOG2E LOG10E PI SQRT1_2 SQRT2 abs acos asin atan atan2 ceil cos exp floor log " +
      "max min pow random round sin sqrt tan"
  )
  var typedArray = Object.getPrototypeOf(Int8Array)
  keepOnly(typedArray, statics)
  keepOnly(
    typedArray.prototype,
    "constructor buffer byteLength byteOffset length set subarray"
  )
  keepOnly(ArrayBuffer, statics + "isView")
  keepOnly(ArrayBuffer.prototype, "constructor byteLength slice")
  keepOnly(
    DataView.prototype,
    "constructor buffer byteLength byteOffset getInt8 getUint8 getInt16 getUint16 " +
      "getInt32 getUint32 getFloat32 getFloat64 setInt8 setUint8 setInt16 setUint16 setInt32 setUint32 " +
      "setFloat32 setFloat64"
  )
}

module.exports = {
  stripToES5: stripToES5,
  // the same, as a script to run in the global object it should strip
  source: "(" + stripToES5.toString() + ")(this);",
}
