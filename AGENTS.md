# AGENTS.md

Notes for AI agents (and people) working on this project. Read this file, then `PORTING.md`, before you change code. Last updated: 2026-12-21.

## What this is

A hand-written translation of ioquake3 (ioq3) to plain ES5 JavaScript: the engine, the botlib and the three game modules (qagame, cgame and the q3_ui menus).

- The same client as ioq3, readable by a person. There is no QVM and no interpreter: the game modules were ported by hand too, and the engine calls them as JavaScript functions.
- Offline, local, single player. `Quake3.htm` is the only page. The player picks a PK3 file from the computer, and the page starts the game with `embedQuake3(config)`. There is no server, no network code and no multiplayer: the local server and the client talk through the in-memory loopback, and bots play as in ioq3.
- Vanilla ES5 with no dependencies, no build step and no libraries.
- No game data in the project. With `?demo` in its address (on the user's web site), the page reads `DEMO.pk3` from its own folder instead; that file is not part of this folder.
- Ported from the user's clone of ioq3 at `~/Downloads/GitHub/ioq3`, at commit 887f3d4c (2026-11-14). That clone holds the user's own commits for an asm.js (Emscripten) build of ioq3, and the port follows them where they apply (see "The user's ioq3 commits").

Status: complete. Menus, single player, bots, all weapons, sound, demos, the console and the setup menus work. On 2026-12-20 the user tested it and reported that everything works.

## The user

- Writes in Spanish; answer in Spanish. Everything in the project is in English: code, comments, `PORTING.md` and this file. Never quote the user's Spanish words in project files; describe what they asked for in English.
- Writes their own JavaScript emulators and ports (Emulatrix.com). Their DOOM port, `~/Downloads/GitHub/DoomJS`, came first, and the preferences written in its `AGENTS.md` apply here too (see "Rules that must not be broken").
- Wants exactly the ioq3 client, in readable vanilla ES5. Anything from ES2015 or later worries them.
- Wants the agent to test the game itself (headless Chrome, see "Testing") instead of asking them to try things.
- Reports bugs in a few words and expects the cause to be found. For problems specific to the web, the fix is usually already in their ioq3 commits for the asm.js build: look there first.
- Considers their asm.js build (`~/Downloads/GitHub/Quake3`) the reference for how the game must behave in a browser.
- Never change, update, reinstall or run Emscripten (`~/emsdk`), and never write anything under it.
- Never download game data. Tests use `~/Downloads/GitHub/Quake3/DEMO.pk3` (the Quake III demo data), read only. For what the demo lacks (the videos `idlogo.RoQ` and `intro.RoQ`, all the maps), the user pointed to `~/Downloads/Quake III Arena.pk3` (the full game in one pk3, about 457 MB), read only too: give it to a test page through a symbolic link or `DOM.setFileInputFiles`, never copy it into the project. Test data stays outside the project.
- Makes all the commits. Never commit or run git in this folder (it is not a git repository today). Reading the history of `~/Downloads/GitHub/ioq3` (`git log`, `git show`) is fine.
- Their e-mail address is private: never send it to an external service. (The contact link of `Quake3.htm` is the user's own text; leave it as it is.)
- Wanted the whole game in one file. During the port the code was one file per C file in `js/`, joined into `Quake3.js` by `tools/build.js`; on 2026-12-20 the user had both folders removed. `Quake3.js` is now the source: change it directly, and do not split it again.
- Then asked for the tools of their DOOM port for Prettier, ESLint and the ES5 check to be copied into `tools/` (see "Tools"), for acorn to be used to verify that the code is pure ES5, and for false positives to be marked with `// eslint-disable-next-line`.
- Wants to be asked before the agent changes the code of the game on its own initiative: once stopped a batch of fixes the agent had started without asking (they were applied after the user said yes).
- Wanted the game to start at 800x600 (`r_mode 4`, as their asm.js build sets it), shown as such in Setup, System, Graphics.
- Wanted the favicon of their asm.js page (a red Q): `Quake3.htm` has the same 16x16 PNG.
- Asked about the Chrome messages `[Violation] 'requestAnimationFrame' handler took Nms` and accepted the explanation: they are Chrome's own diagnostics, shown only at the Verbose level of the console, for the frames that load something (see "Main loop"). The asm.js build shows them too. Later the same day they asked for 10 agents to find how to make them go away, on one condition: the game must look and play exactly as before, with no difference the player could notice. The result is history item 23: only `vid_restart`, `snd_restart` and the first start after Chrome is opened can still show one, which the user chose to leave as they are.

## Folders outside the project

- `~/Downloads/GitHub/ioq3`: the C source (the user's clone, with their asm.js commits). Read only.
- `~/Downloads/GitHub/Quake3`: the user's asm.js build of ioq3 (`Quake3.htm`, `Quake3.js`, `DEMO.pk3`, favicons). Read only. Its page passes `+set r_mode 4 +set r_fullscreen 0 +set r_overBrightBits 0 +set sv_pure 0 +set net_enabled 0` to the engine. What it runs, when comparing with it:
  - The renderer is renderergl2 (its build turns renderergl1 off), not the renderergl1 of the port. Both draw on WebGL 2, or WebGL 1 where the browser has no WebGL 2 (its Emscripten flags `MIN_WEBGL_VERSION=1` and `MAX_WEBGL_VERSION=2`; its `sdl_glimp.c` asks for OpenGL ES 3.0, then 2.0). The sound is OpenAL over Emscripten's Web Audio (`s_info` shows the vendor Emscripten, the renderer WebAudio), like the port's default backend (see "Sound").
  - `ui.qvm` and `cgame.qvm` are the user's ioq3 builds, embedded in its page. `qagame.qvm` is the old one of the pk3 (of `DEMO.pk3`, for the demo). The QVMs use the C library replacements of `bg_lib.c` (the `bg_lib.js` section of each module); the engine uses musl, the C library of Emscripten.
  - Its page writes every chosen file into the game folder, and ioq3 reads the pk3 files sorted by name.
- `~/Downloads/GitHub/DoomJS`: the user's DOOM port. Read only. Its tools for Prettier, ESLint and the ES5 check were copied into `tools/` (see "Tools"). It was `~/Downloads/GitHub/Doom` until 2026-12-20; `~/Downloads/GitHub/doom` is now the original linuxdoom source, and since the macOS file system ignores case, the old path leads there.
- A backup copy of this project, made by the user on 2026-12-20 before `js/` and `tools/` were removed, lies next to it in `~/Downloads/GitHub`. It is the user's: never change or delete it.
- `~/emsdk`: never touch.

## Layout

```
Quake3.htm   the page and its CSS: the red button picks the pk3 files and a profile (or plays DEMO.pk3 with ?demo), ?lrusso adds the user's profile, calls embedQuake3; Ctrl+1, Ctrl+3, Ctrl+F
Quake3.js    the whole game, in one function: 233 sections (122 engine, 111 in the three modules), about 221,000 lines
PORTING.md   how the C code was translated: layout, types, structs, module interface, printing, errors
AGENTS.md    this file
tools/       the user's Prettier and ESLint scripts and the ES5 checker (Node); not needed to play
```

Every section of `Quake3.js` starts with a line like `//### server/sv_main.js ####...`, named after the C file it translates (indented by 2 spaces in the engine, 4 inside a module). A search for `### server/sv_main.js` finds it. In comments and docs, a name like `sv_main.js` means that section. The order:

- Engine: `qcommon/` (shared code, cvars, commands, files, the pk3 inflater, the collision model, messages), the public headers (`keycodes.js`, `tr_types.js`, `tr_public.js`, `g_public.js`, `cg_public.js`, `ui_public.js`), `botlib/`, `server/`, `client/` (including the sound system, `snd_*.js`, its OpenAL, `qal.js`, and the RoQ player, `cl_cin.js`), `renderer/` (renderergl1 plus `qgl.js`, see "Video") and `sys/` (the browser side).
- Then the modules, each after a line `//### module <name> ###`: qagame (the `game/` sections, with the bot AI `ai_*.js`), cgame (`cgame/`) and ui (`q3_ui/` and `ui/ui_syscalls.js`).
- The `bg_*.js` sections appear in qagame and cgame, and `bg_public.js` and `bg_misc.js` in ui too, like C compiles them into each binary. `bg_lib.js` is in all three. They are copies: a change to one must be made to every copy.

## Not bugs: the deliberate differences from ioq3

The port differs from the ioq3 C code on purpose in many places: what the user's asm.js build does, what a browser needs, undefined behaviour of C made defined, the precision of floats, and a few arrays made once for speed. `PORTING.md` lists them all, under "Deliberate differences from ioq3", and each one has a `// JS:` comment in the code that gives its reason.

- They are not errors. An agent that reviews the port against C must read that list first, and must not report them or change them back to C. Give that instruction, and the path of `PORTING.md`, to every review agent.
- A `// JS:` comment marks an intended difference. Report it only when the comment is wrong about what the code or C does.
- The asm.js build is not ioq3 everywhere: it runs renderergl2, the C library of Emscripten, QVMs, and the old qagame of the pk3. A difference from it is not always a porting error (see the end of that list).
- Add every new deliberate difference to that list, with its reason, in the same change.

## Rules that must not be broken

1. **ES5 only**, the language and the library: `var` and function declarations, no `let`, `const`, arrows, classes, template strings, `Map`, `Set`, `Promise`, `Object.assign`, `Math.imul`... Typed arrays only with `set`, `subarray`, indexing and `length` (their `slice`, `fill` and `copyWithin` are ES2015): `Q_fill(array, value, start, end)` (`q_shared.js`) replaces `fill`. `Math.fround` and `Math.imul` only through `Q_fround` and `Q_imul`, which use them when the browser has them. Browser APIs newer than 2015 only behind feature detection. The script of `Quake3.htm` is ES5 too (it reads `DEMO.pk3` with `XMLHttpRequest`, not `fetch`). `node tools/check.js --load` must find nothing (see "Tools").
2. **The function of all the code.** `Quake3.js` is a header comment, `"use strict"`, the line `;(function () {`, the origin check (the first statement: the script stops if it was loaded by a page of another origin), the sections, and the last line `})()`. Nothing but comments may come before `"use strict"`, and no section adds another.
3. **Only four names reach the page**, all set in `sys/sys_main.js`: `embedQuake3`, `requestEmulatorFullscreenQuake3`, `toggleSoundQuake3` and `downloadProfileFileQuake3` (added on 2026-12-20, when the user asked to save the profile as the asm.js page does). Add another only if the user asks.
4. **Load order.** Code that runs while the script loads (a top-level `var x = new foo_t()`) may only use what earlier sections define; functions can be used before their declaration.
5. **Modules.** Each module is a factory, `Q3_Module_<name>`, registered with `Q3_RegisterModule`; `VM_Create` (`vm.js`) makes a fresh instance, which resets the module's globals like reloading a DLL. A module name that hides an engine name (each module's `Com_Printf` and `Com_Error`, a local `tr`...) gets `// eslint-disable-next-line no-shadow` on the line before. The traps (`g_syscalls.js`, `cg_syscalls.js`, `ui_syscalls.js`) are the contract with the engine: strings are returned, structs are filled in place (see `PORTING.md`).
6. **C semantics.** `int` math with `| 0`, unsigned with `>>> 0`, strings of char codes 0 to 255, struct copies with `name_copy(src, dst)`, never `a = b` for a struct value. `PORTING.md` has the full list.
7. **Mark every deviation** from C with a `// JS:` comment that gives the reason. Keep the C names, order and comments.
8. **Nothing is stored between visits**: no `localStorage`, `sessionStorage`, IndexedDB or cookies. Files the game writes (`q3config.cfg`, demos) live in memory while the page is open.
9. **The console stays clean** in Chrome: no errors, warnings or deprecation notices, and no `console` calls in the code. Errors are shown in the game's own message box (`Sys_ShowMessage`).
10. **Promises only through `Sys_WhenDone`** (`sys/sys_main.js`), the only place with a `.then`. It is called only when the result has a `then`, always with a failure callback. The port never creates a Promise. Its users: `requestPointerLock`, `requestFullscreen` and the `AudioContext` `suspend`.
11. **Gestures.** Pointer lock, fullscreen and starting the audio only happen inside the handler of the user's event (`Sys_UserGesture` is called by every key press, click and touch).
12. **The page** keeps the look of the user's other emulator pages: black, one red round button in the middle, the spinner while loading, the contact link at the bottom right, `?demo` and `?lrusso`. The canvas fills the whole window, even if that stretches the picture; no crosshair mouse pointer (the normal pointer, hidden by pointer lock while playing). The game pauses while the window does not have the focus. QUIT reloads the page.
13. **Format, lint and check** every change (see "Tools").

## Tools

`tools/` holds what the user asked to bring from their DOOM port (2026-12-20). Run them from the project folder; they are not needed to play.

- `prettier.js` and `eslint.js` are the user's own scripts, copied unchanged from `~/Downloads/GitHub/DoomJS/tools/`: never change them.
  - `node tools/prettier` checks, and `node tools/prettier fix` rewrites, every `.js`, `.htm` and `.md` file under the folder it runs in. Settings: 2 spaces, no semicolons, `printWidth` 85, `trailingComma` es5, `arrowParens` always. Write code and text already in that format.
  - `node tools/eslint` checks every `.js`, `.htm` and `.html` file under the folder it runs in. Its rules: `no-undef`, `no-unused-vars` (an unused argument starts with `_`, an unused catch parameter is called `err`), `no-shadow`, no `++` or `--` (except a lone `i++` in a `for` update), no `+=` (write `x = x + y`), braces on every block, one variable per `var`, double quotes, function declarations, no `console`. It parses with `ecmaVersion` 2020, so it does not check ES5: that is `check.js`. Its output through a pipe can be cut off when it exits: send it to a file and check for its summary line.
  - Both are ES modules in `.js` files, so Node 22 prints a `MODULE_TYPELESS_PACKAGE_JSON` warning first; it is harmless. `Quake3.js` takes a few seconds in each.
- `check.js` is the ES5 checker of the DOOM port, adapted to `Quake3.js` (its header lists the checks). It parses `Quake3.js` and the script of `Quake3.htm` with acorn in ES5 mode; checks the function of all the code; looks for names declared twice or nowhere in the engine and in each module; for variables used before their declaration while the engine or a module is made; for browser storage; and for the library after ES5 (`Math.imul`, `.fill`, `.then` outside `Sys_WhenDone`...). With `--load` it runs `Quake3.js` in a Node vm context stripped to the ES5 library, and checks that it gives the page only its four functions. `--section name.js` limits the report to one section.
- `es5only.js` (from the DOOM port) strips a global object down to what ES5.1 has; `check.js --load` uses it, and so can a test page (see "Testing").
- A false positive of `check.js` (a C struct field called `keys`, the `repeat` of a `KeyboardEvent`, the guarded `Math.fround` of `Q_fround`) is marked with a bare `// eslint-disable-next-line` (no rule named) on the line before, as for ESLint, and `check.js` skips that line. A directive that names rules (`no-unused-vars`, `no-shadow`) is for ESLint only: `check.js` still checks its line.
- `check.js` needs acorn: `npm install` inside `tools/` (`package.json`; `.gitignore` leaves out `node_modules/`). Acorn 8.19.2 is in the npm cache of this computer, so `npm install --offline` works without the network. Careful: Prettier and ESLint read every file under the folder they run in, `tools/node_modules` too, so with acorn installed `node tools/prettier fix` would rewrite acorn's files and ESLint would report problems in them. Check on a copy of the project without `node_modules`, or remove it before running those two.
- State on 2026-12-20: `node tools/check.js --load` finds no problems in 233 sections; Prettier finds nothing in any file; ESLint finds nothing in `Quake3.js` and the tools, and 4 `no-undef` errors in `Quake3.htm` (its script calls the four page functions, which `Quake3.js` defines). New code must keep it so.

## How the browser side works

### The page

- Runs only when it is not inside a frame (`window.top === window.self`).
- Without `?demo` the red button opens a file chooser for several files, as in the asm.js page: every `.pk3` is part of the game (one pk3, or `pak0.pk3` to `pak8.pk3` of the full game, chosen in any order), and a `.cfg` file chosen with them (the `q3config.cfg` the game writes) is the profile of the player. Without a pk3 nothing starts. The files are read with `FileReader.readAsArrayBuffer` and given to `embedQuake3` (`gameFiles` and `profileFile`). With `?demo` the button reads `DEMO.pk3` next to the page with `XMLHttpRequest` (this needs a web server: from `file://` the browser refuses the request).
- `?lrusso` (with `?demo` or with chosen files, as in the asm.js page) starts the game with the user's own profile, embedded in the page in base64 (`myProfile`, given to `embedQuake3` as `profileFile` by `customProfile`). A `.cfg` chosen with the pk3 files wins over it, as in the asm.js page, where the chosen one goes to the home folder, which is searched first. The embedded profile is a copy of `~/Downloads/q3config.cfg` as it was on 2026-12-20 (name Leo, `color1` and `color2` 7, `r_mode` 4); to update it, encode that file in base64 again.
- Keys of the page (Cmd instead of Ctrl on a Mac), each with `preventDefault` and `stopPropagation`, so the browser does not act on it and the key does not reach the game: Ctrl+1 calls `downloadProfileFileQuake3`, which saves the `q3config.cfg` of the game as a file (the asm.js page does it with Ctrl+P; the user chose Ctrl+1 here); Ctrl+3 calls `toggleSoundQuake3`; Ctrl+F calls `requestEmulatorFullscreenQuake3`.
- `cbStarted` hides the spinner when the first frame is on the screen.

### embedQuake3(config)

- Options: `container` (the id of a `<div>`, required), `gameFiles` (an array of `{ name, data }`, the name of a pk3 file and an ArrayBuffer) or `gameFile` (one pk3, an ArrayBuffer), one of the two required, `profileFile` (an ArrayBuffer, a `q3config.cfg`, optional), `soundEnabled` (true or false, default true), `soundVolume` (0 to 1, default 0.8) and `cbStarted` (a function). A wrong or unknown option throws an Error before anything starts. It can be called once per page.
- Each pk3 of `gameFiles` goes into `baseq3` of an in-memory file system with its name; `gameFile` becomes `baseq3/pak0.pk3`. `FS_AddGameDirectory` reads the pk3 files sorted by name, as C does, so a later one (`pak8.pk3`) overrides an earlier one (`pak0.pk3`), whatever the order in which they were given.
- The profile becomes `baseq3/q3config.cfg` of the in-memory home folder (`FS_SetHomeFile`, the `fs_homepath` of C), where the game also writes its configuration, so `Com_ExecuteCfg` runs it at start, after `default.cfg`. It is not kept after the page closes (rule 8).
- With no command line but `+set` (always, here), `Com_Init` plays `idlogo.RoQ`, then `intro.RoQ` while `com_introplayed` is 0, as C does. The demo data has no videos; a profile written by the game has `com_introplayed` 1, so with it only the logo plays.
- The only command line is `+set s_volume <soundVolume>` when given.
- It makes a wrapper `<div>`, the canvas (stretched to 100% of the element) and the message box inside the element, then runs `main` (`Com_Init`) and starts the loop.

### Main loop

- `requestAnimationFrame` calls `Sys_LoopFrame`, which runs one `Com_Frame`. `com_maxfps` defaults to 0, as in the Emscripten build: the browser sets the pace. With a `com_maxfps` (or `com_maxfpsUnfocused`) set, `Com_Frame` returns without running a frame until it is time, where C sleeps, with the bias of C (`Com_TimeVal`), so `com_maxfps 30` gives 30 frames per second.
- On window `blur` the loop pauses and the audio is suspended; on `focus` both resume.
- The start runs in parts (see "Startup in parts" in `PORTING.md`): `main` runs the beginning of `Com_Init`, and the next frames run the rest of it and the huffman trees of `MSG_Init`, at most about 30 ms a frame, before the first `Com_Frame`.
- The cgame loads a map in steps, one for each loading screen of C, and the browser shows each screen ("collision map", "sounds", "graphics", "game media", every item with its icon, every client), as the asm.js build does with Asyncify (which the user did not want here). A step that drew a screen ends the frame, so no screen is skipped. While it loads, `Com_Frame` runs only the next steps (`com_suspended`), 10 ms a frame. The world, the game media and the sounds, which draw nothing, are cut into steps too (16 ms a frame for the world), and the screen of the map name is not drawn, so "graphics" stays on the screen while the world loads, as before. See "Map loading in steps" in `PORTING.md`.
- Also in steps: the server part of `map` (`SV_SpawnServer`, 20 ms a frame, with the bots of `G_InitGame`), and the restart of the renderer and the UI before the cgame and after an error such as `disconnect`. `vid_restart` and `snd_restart` still restart them in one frame of about 40 to 53 ms (a step would show the black canvas of `GLimp_SetMode`).
- Measured in headless Chrome over a session of 5,500 frames (start, `map q3dm17`, 3 bots, `vid_restart`, `map q3dm1`, `snd_restart`, `map q3dm7`, `map q3tourney2`, a demo): 2 frames over 50 ms (`vid_restart` 53, `snd_restart` 52) and 9 over 30 ms; before, 26 frames over 50 ms, up to 551 ms (the world of q3dm7). About 0.3 s for the cgame part of q3dm1 (before, 0.7 to 0.85 s). Walking, fighting and bots: no frame over 50 ms.
- `Sys_Quit` stops the loop and reloads the page. `Com_Error` throws a `Q3Error`; the frame catches drops like the C `longjmp`, and fatal errors are shown in the message box.

### Video

- `sys/sdl_glimp.js` takes a WebGL 2 context on the canvas (`webgl2`), else a WebGL 1 context (`webgl`, else `experimental-webgl`), as the asm.js build does (`GLimp_CreateContext`); on `vid_restart` the canvas gives back the context it has. `GL_VERSION` says which one (`1.3 Quake3JS emulation on WebGL 2`, or `1`). Both draw the same picture: the generated shaders are GLSL ES 1.00, and the limits of WebGL 1 on textures are kept on WebGL 2; WebGL 2 only gives 32 bit indexes and the depth texture (to read depth, `QGL_ReadDepth`) without extensions. The renderer is renderergl1, drawing through `renderer/qgl.js`, an emulation of the OpenGL 1.x calls it uses: each combination of state (texture environment of two units, alpha test, clip plane) gets a generated GLSL program, cached. `QGL_Init` starts the 8 programs the game data draws with (4 states, with and without the clip plane), so that the GPU process compiles them while the game starts; with `KHR_parallel_shader_compile`, `QGL_Present` reads one finished program per frame without waiting. Any other state is compiled the first time it is drawn.
- With `r_ignoreGLErrors` 1 (the default), the WebGL error is read once at the end of a frame (`QGL_Present`), not after every image: each read waits for the GPU process (see "A browser instead of a window" in `PORTING.md`).
- The renderer draws into a framebuffer, which is copied to the canvas through the gamma ramp of `GLimp_SetGamma`, so `deviceSupportsGamma` is true and brightness (`r_gamma`) works. Overbright is never on: C turns it off in a window (`glConfig.isFullscreen` is always false here), and the asm.js page passes `r_overBrightBits 0`.
- The window of C has no alpha channel, so the destination alpha of its blends (`GL_DST_ALPHA`, `GL_ONE_MINUS_DST_ALPHA`) is always 1. The framebuffer is cleared with alpha 1 and `qgl.js` never writes its alpha (`colorMask`), to get the same; without it, shaders that blend with the destination alpha (the fire of q3dm17's medallion) were far too bright. That clear turns the scissor test off: the WebGL context lives through `vid_restart` and keeps the scissor box of the old size, which once left the alpha at 0 outside it (see history item 18).
- The vertex shaders declare `invariant gl_Position`, so the stages of a shader, drawn by different programs with the depth test `GL_EQUAL`, get the same depth, as OpenGL guarantees.
- The canvas size comes from `r_mode`, whose default is 4 (800x600, `tr_init.js`, a `// JS:` change from ioq3's -2). `r_availableModes` stays empty (`GLimp_DetectAvailableModes`), so the Graphics menu offers its builtin list. `r_fullscreen` has no effect and the menu's Fullscreen is locked Off; browser fullscreen is the page's business (`requestEmulatorFullscreenQuake3`).
- The canvas is stretched over the window by the CSS of the page and keeps the size of the mode, unless `r_allowResize` is 1 (its default is 0): then, as a resizable window of SDL, the game follows the size of the page and `r_mode` becomes -1 (`glimp_resizable`, `IN_OnResize`). Before this, a resize gave the game the size of the page even with `r_allowResize` 0, and the user's profile lost 800x600.

### Input

- `sys/sdl_input.js`: keyboard, mouse with pointer lock, touch, and the wheel. Its listeners do what SDL2 2.32.8 does under Emscripten in the asm.js build, and keep SDL's keyboard and mouse state (repeat, modifiers, mouse focus and position):
  - The keycode comes from `keyCode` (`emscripten_keycode_table`, Emscripten's table), the scancode from `code`, and the text from the `charCode` of `keypress`. `IN_TranslateSDLToQ3Key` is the switch of C on `SDLK_*`. So the keys of a Spanish keyboard give what the asm.js build gives (ñ on a Mac is `;`; on a PC, with `keyCode` 192, it opens the console), and the Cmd and Windows keys give `K_SUPER` (the asm.js build is not an `__APPLE__` build).
  - Browser defaults are blocked as SDL does, except the Ctrl+V keydown, left to the browser so that pasting works (`Sys_OnPaste`).
  - Only the mouse buttons 0 to 2 are handled, as in SDL: the browser handles the others (its back button goes back in the history, as in the asm.js build; the user chose to keep it so).
  - While the pointer is free, its absolute motion reaches the game. The click that locks the pointer again also reaches the game. The lock is asked for as `JSEvents.deferCall` does, but only while the page handles an event of the user (rule 11): after the first click on the canvas (the user's commit a1fa5678), then at the next event when the game wants it again.
  - Window blur releases the keys (`IN_ResetKeyboard`, like SDL), not the mouse buttons.
- The wheel adds up its movement like SDL2 under Emscripten (one step per 100 pixels, 3 lines or 1/80 of a page) and sends whole steps only, so a light touch of a trackpad is no longer a step.
- Mouse motion is scaled like SDL2 under Emscripten (`Emscripten_HandleMouseMove`): the movement in page pixels times the canvas size (800x600) over its size on the page, with the fractions kept and the rest cut toward zero. The canvas fills the window, so the view turns as slowly as in the asm.js build (in a 1280-pixel-wide window, 1000 pixels of movement are 625 counts, 68.75 degrees with the default `sensitivity` 5).
- The console opens with the key left of 1. In a game, with `con_autochat` 1 (ioq3's default), console text that does not start with `/` is sent as chat.

### Sound

- Two backends, as in ioq3 built with `USE_OPENAL` (the asm.js build):
  - OpenAL, the default (`s_useOpenAL` 1): `client/snd_openal.js` translates `snd_openal.c`, and `client/qal.js` translates Emscripten's OpenAL (`libopenal.js`) for the calls `snd_openal.c` makes. Each source is a Web Audio panner (equal power, inverse distance) with its gain, as in the asm.js build; `s_info` prints the same block ("Allocated 96 sources.", vendor Emscripten, renderer WebAudio, the same extension strings).
  - The DMA backend (`s_useOpenAL 0`, then `snd_restart`): `snd_dma.js` and `snd_mix.js` mix into the buffer that `sys/sdl_snd.js` (`SNDDMA_*`) plays with Web Audio.
- Both use one `AudioContext` (`snd_audioContext`), made on the first user gesture: `Sys_UserGesture` calls `SNDDMA_UserGesture` and `QAL_UserGesture`, `Sys_OnFocus` calls `SNDDMA_Activate` and `QAL_Activate`. Before that gesture the OpenAL objects run on the clock of the page and keep their samples; the gesture attaches them.
- `soundEnabled: false` and `toggleSoundQuake3` turn the output off and on (a gain node of each backend, `Sys_ApplySound`). Only WAV sounds are supported (`snd_codec_wav.js`), which is what the game data uses.
- As in Emscripten, each `snd_restart` with OpenAL leaves an empty context with its timer of 25 ms (`qalcDestroyContext` refuses the current context).

## The user's ioq3 commits

The user's commits in `~/Downloads/GitHub/ioq3` (by date) and where they stand in the port:

- 7c9d0a71 (2026-05-15), fixes for the asm.js build: no CD key check, the brightness control not greyed out, a sound codec warning removed, the lightning fallback for renderergl2. Part of the ported code.
- 2e60d283 (2026-05-15), "Show loading wallpaper during map load": it turns Asyncify on, so that every loading screen of a map reaches the browser. The port does the same without Asyncify (see "Main loop").
- 8a4844d1, 111e166f, a1fa5678 (2026-05 and 2026-06), pointer lock: never released by the code, taken again after `vid_restart`, first taken after a click on the canvas. `sdl_input.js` sets `mouseCanGrab` on the first `SDL_MOUSEBUTTONDOWN`, as that commit does, and asks for the lock in the handler of an event of the user; it keeps the lock on `vid_restart` (SDL releases it and Emscripten asks again, with the same result). That the code never releases it was not checked one by one.
- b4de56aa (2026-05-20), the builtin resolution list: in `GLimp_DetectAvailableModes`.
- f479c3aa (2026-05-20), Fullscreen locked Off in the Graphics menu: in `ui_video.js`.
- 76c6b600 (2026-05-30), the demo data has no `lightningBoltNew` shader: ioq3 fixed it in renderergl2 only. The port applies it to renderergl1 in `R_FindShader` (`tr_shader.js`), which uses `lightningBolt` instead; without it the lightning gun showed ugly bursts.
- 887f3d4c (2026-11-14), voice chat disabled: VoIP is left out of the port anyway.
- The other commits remove logs or add build scripts for the asm.js build.

## Testing

Test tools and pages are kept outside the project (a scratch folder), and so is the test data. The scratch folder of the agent was wiped by a reboot on 2026-12-20; the tools described here have to be written again when needed.

### Headless Chrome

- Start the installed Chrome (`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`) with `--headless=new`, a scratch `--user-data-dir`, `--remote-debugging-port=<port>`, `--allow-file-access-from-files` (so that `?demo` can read `DEMO.pk3` from `file://`) `--window-size=1280,800` and `--mute-audio`. Puppeteer's headless shell crashes with WebGL; the real Chrome works, WebGL and Web Audio included.
- Always pass `--mute-audio`, and tell every agent that starts Chrome to do the same: without it a headless Chrome plays the game sound on the user's speakers (on 2026-12-20 ten agents running tests at once deafened the user). Web Audio still runs with it (contexts, buffers, analysers); only the output is silent.
- Drive it over the DevTools protocol with Node 22's built-in `fetch` and `WebSocket`: `/json/list` for the page, then `Runtime.evaluate`, `Input.dispatchKeyEvent` (with `code` and `windowsVirtualKeyCode`), `Input.dispatchMouseEvent` (`mouseWheel` for the wheel), `Page.captureScreenshot`, and `Runtime.consoleAPICalled`, `Runtime.exceptionThrown` and `Log.entryAdded` to prove the console stays clean.
- Put a test copy of `Quake3.htm`, `Quake3.js` and `DEMO.pk3` in a scratch folder, open `Quake3.htm?demo` and click the middle of the window.
- Headless Chrome never grants pointer lock, so mouse movement and clicks do not reach the game: use the keyboard, or console commands (`bind f +attack`, then hold F). To test the mouse anyway, define `document.pointerLockElement` with `Runtime.evaluate` as a getter that returns the canvas, click the canvas once (the game takes the mouse only after a click on it), then `document.dispatchEvent(new MouseEvent("mousemove", { movementX: ... }))` with the console closed (an open console releases the mouse), and read the yaw with `/viewpos` before and after.
- Type console commands with a leading `/` (see "Input"). A `map` or `devmap` command closes the console when the map is on the screen; other commands leave it open. `cg_*` cvars exist only once cgame is loaded, as in C.
- To measure frame times, wrap `requestAnimationFrame` (and the WebGL calls of interest) with `Page.addScriptToEvaluateOnNewDocument` before the page loads.
- To see what the browser shows frame by frame (the loading screens of a map), use `Page.startScreencast` and save every `Page.screencastFrame` (acknowledge each one with `Page.screencastFrameAck`). `Page.captureScreenshot` alone can miss them, and in headless Chrome the screencast too can miss screens while the frames are busy.
- To reach the names inside the function of `Quake3.js`, test with a copy that has one line added before its last `})()`: `window.__q3eval = function (s) { return eval(s) }`, which evaluates code in the scope of the engine (`Cbuf_AddText`, `clc`, `QGL_Present`...). To know exactly which loading screens were shown, wrap `QGL_Present` through it to note the screen it presents (`clc.state` and `cg.infoScreenText`, from a similar line in the cgame factory), and keep the last one of each `requestAnimationFrame`: only the canvas at the end of a frame reaches the screen.
- `DOM.setFileInputFiles` on `#file-input` gives the page several files in a chosen order: a reverse order tests that the pk3 files are sorted (`/path` lists `pak8.pk3` before `pak0.pk3`). `Browser.setDownloadBehavior` with a scratch `downloadPath` catches the file of Ctrl+1.
- To prove the code only needs the ES5 library at run time (what `check.js` can not see, like a typed array `slice`), give `require("./tools/es5only.js").source` to `Page.addScriptToEvaluateOnNewDocument`: the page loses `Promise`, `Math.imul`, typed array `fill` and everything else after ES5 before `Quake3.js` runs. On 2026-12-20 the menus, q3dm1, every weapon, `screenshot`, bots and q3dm17 ran so with a clean console.
- To test WebGL 1 on a browser with WebGL 2, give `Page.addScriptToEvaluateOnNewDocument` a script that makes `HTMLCanvasElement.prototype.getContext` return null for `webgl2`. A script given so stays for every later page of that tab: restart Chrome after it. To compare the two pixel by pixel, record a demo once and play it with `timedemo 1` in both (each frame then advances 50 ms of the demo), reading the framebuffer at the same `clc.timeDemoFrames`; two separate runs of a map never show the same frame.

### ES5 with acorn alone

Besides `check.js`, the syntax can be verified with acorn by itself: `node tools/node_modules/acorn/bin/acorn --ecma5 --silent Quake3.js` (no output and exit code 0 when it is ES5), and `acorn.parse(code, { ecmaVersion: 5 })` on the inline script of `Quake3.htm`. A negative control (`let`, an arrow, a template string, `class`, a shorthand property, `for...of`) must be rejected in the same mode. All of this passed on 2026-12-20.

### Against the C code

- A ported part is compiled from the same C files with stubs into a test program, both sides run seeded random inputs, and the outputs are compared. The C program is built with `-Dfloat=double`, so both sides compute with doubles and the outputs must match exactly.
- Results: the collision model matched on every trace of the four maps of the demo; `Q_stricmp`, `Q_stricmpn` and `Q_strncmp` on 200,000 cases; the inflater matched zlib on all 1394 entries of `DEMO.pk3`, and refuses truncated input instead of hanging.
- The functions of the C library were compared with musl's own source (and `bg_lib.c` with its float math), built with clang `-fsigned-char -ffp-contract=off -fwrapv`, and ioq3's `COM_ParseExt`, `Cmd_TokenizeString2` and filters. All matched: `strtod` (end and value, decimal and hexadecimal), `atof` and `Q_isanumber` on 100,300 strings; the engine `atoi` and the module `atoi` and `atof` on 100,018; `Q_sprintf` (`Q_FormatFloat`, which replaced `Q_ToFixed`) on about 30,000 `%f`, 30,000 `%e` and 40,000 `%g`, and `%c`; `COM_ParseExt` and `Cmd_TokenizeString2` on 50,000 strings in each mode; `Com_Filter` and `Com_FilterPath` on 100,000 cases; the engine and module `rand` on 206 seeds; `R_NoiseInit` on 206 seeds.

### What was verified in Chrome

- The main menu, Setup (Graphics shows 800x600), CHOOSE LEVEL and single player games.
- q3dm1, q3dm7, q3dm17 and the other demo maps, with bots (kills, chat, items); the black sky of q3dm17 is correct (its shader uses `gfx/colors/black.tga`).
- Every weapon fired, with its effects; the lightning gun shows its textured beam.
- `map_restart`, `vid_restart`, `snd_restart`, `kill`, `disconnect`, demo recording and playback.
- The wheel: 25 small trackpad events make one weapon change, three notches make three.
- About 59 frames per second at 1280x800 on q3dm17 with bots; the console clean in every run.

## History (2026-12-19 to 2026-12-21)

The port was written section by section from ioq3, with several agents working in parallel on the renderer, the sound, the client, the bot AI and the browser side, then joined and tested. The bugs found while testing, and their fixes:

1. "Illegible server message" when a map loaded: the nested `Com_EventLoop` of `CL_DownloadsComplete` overwrote the buffer of the outer one. `Com_EventLoop` now has one buffer per call depth.
2. The log had no line breaks: `Com_Printf` cleaned the text with `Q_CleanStr`. It now passes it raw to `Sys_Print`, as C does.
3. `set`, `seta` and other commands were unknown: `Cmd_Init` emptied the command table after `Cvar_Init` had filled it.
4. Bots crashed `BotAILoadMap` on q3dm7 and q3dm17: the botlib traces with entity -1; `SV_ClipMoveToEntities` checks for it.
5. `%f` rounded near ties wrongly (0.45 gave "0.4"): `Q_ToFixed` now rounds exactly like C (since replaced by `Q_FormatFloat`, see 17).
6. The inflater hung on truncated input: it now throws, and a broken pk3 entry is a fatal "Corrupted pk3 file" error.
7. The lint tool gave a false zero (paths, cut-off output, the moved DoomJS folder); once fixed it found 20 hidden `tr` names, now marked.
8. A power outage rebooted the machine on 2026-12-20: the scratch tools were lost, and one renderer review against C (`tr_surface`, `tr_shade`, `tr_backend`, `tr_cmds`, `tr_init`) ended without results. The project was intact.
9. The user reported a mouse wheel that went wild at the lightest touch (fixed with the accumulation of SDL2) and bursts of the lightning gun that looked bad (fixed with the fallback of their commit 76c6b600).
10. The default resolution became 800x600 and the favicon the red Q of the asm.js page.
11. `js/` and `tools/build.js` were removed; `Quake3.js` became the source. Its section lines lost their `js/` prefix, its header was rewritten, and it was formatted with Prettier as a whole (lines longer than 85 characters once the sections were indented).
12. The tools of the DOOM port were copied into `tools/`, and `check.js` was adapted to the engine and its three modules. It found 34 uses of the library after ES5 that would have stopped the game in an ES5 browser, now fixed: 21 typed array `fill` (now `Q_fill`; one of them in `R_CreateDefaultImage`, at renderer start), 1 `copyWithin` (`jpeg.js`, now `set` and `subarray`), 6 `Math.fround` without a check (`tr_image.js`, now `Q_fround`), 5 `Math.imul` (`tr_model_iqm.js`, now `Q_imul`) and 1 `.then` outside `Sys_WhenDone` (`SNDDMA_Resume`). Its 14 false positives were marked with `// eslint-disable-next-line`.
13. At the user's request, the 757 C definitions that nothing uses (581 variables and 176 functions), which ESLint reported, were marked with `// eslint-disable-next-line no-unused-vars` (merged into the `no-shadow` directive already above 4 of them). `check.js` was changed to skip only the lines after a bare directive.
14. The user compared the port with the asm.js build and reported two differences:

    - The energy cell of the railgun (and the rail) was red here and white there. The asm.js build runs the qagame of the demo data (`vm/qagame.qvm` of `DEMO.pk3`), older than ioq3's: it reads the userinfo key `color`, not `color1` and `color2`, and puts only `c1` in the configstring. The player's color is empty there, and cgame (`CG_ColorFromString`) shows an empty color as white. Bots get `color` from `g_bot` and are red in both. The default of `color1` is now 7, white (`cl_main.js`, with a `// JS:` comment). At the user's request `color2`, which colors the rings of the rail (drawn only with `cg_oldRail` 0), is white too, as in the asm.js build, where nobody has a `c2`: its default in `cl_main.js` and the default for bots in `G_AddBot` (`g_bot.js`) are 7 instead of 5. The configstrings then show `c1\7\c2\7` for the player and `c1\4\c2\7` for a bot.
    - The mouse was more sensitive here: SDL2 under Emscripten scales the motion by the canvas size over its size on the page (see "Input"), and `IN_OnMouseMove` now does the same.
    - Both fixes were verified in headless Chrome (the `color2` change too): a white cell and rail with `color1` "7" as the default, and the yaw turning by the expected 625 counts for 1000 pixels in a 1280-pixel-wide window, with the fractions of small moves kept.

15. The user reported that the intro video did not play (it does in the asm.js build, with the full game data) and that the asm.js page takes a profile with the pk3:

    - `Com_Init` called `Com_AddStartupCommands` but dropped its result and left out the default action of C (`cinematic idlogo.RoQ`, then `nextmap` set to `cinematic intro.RoQ` while `com_introplayed` is 0), and the cvar `com_introplayed` was never registered. Both were added as in `common.c`. Verified with `~/Downloads/Quake III Arena.pk3`: the logo, then the intro, Escape to the main menu.
    - The page's file chooser takes several files (the pk3 and a `.cfg` profile), and `embedQuake3` has the option `profileFile` (see "The page" and "embedQuake3(config)"). Verified: a test profile set `name`, `color1`, `cg_drawFPS` and `com_introplayed` 1, so only the logo played. The asm.js page also saves the current `q3config.cfg` with Ctrl+P and accepts several pk3 files; both were added later (see 16).

16. The review by 5 agents (engine and server, client with sound and input, renderer, cgame, qagame with the bot AI and botlib) found no bug that changes normal play, and a list of small differences from C. At the user's request, all of them were fixed. All are in "Deliberate differences from ioq3" of `PORTING.md` where they are not plain C again:

    - Engine: the `com_maxfps` throttle of C (`Com_TimeVal`, bias); a command line longer than 1023 characters keeps the rest of the buffer (`Cbuf_Execute`); mouse events merged in the queue (`Sys_QueEvent`); the newline of `vstr`; `map` with no name; the message of `NET_CompareBaseAdrMask`; the step through the samples of a video in float (`S_Base_RawSamples`).
    - Renderer: `invariant gl_Position`; `shaderRGBA` and `modulate` as bytes; `R_GetTag` with a missing tag; `qglMultiTexCoord2fARB` like OpenGL; the gamma table in float; `InvertCtrl`; the arrays of `tr_marks.js` made once.
    - cgame: the loading text centred like C (`UI_DrawProportionalString`); the scoreboard line no longer cut at 63 characters; `hitTime` of `CG_ReflectVelocity` and the time of `CG_FadeColor` as integers; the paths of player models cut at `MAX_QPATH`; notes on the float literals; the key `,` of the Controls menu.
    - qagame and botlib: `AAS_BoxOnPlaneSide2` in float (the area links then match C on every map of the demo); entity string fields compared with null; the chat message of bots cut at 256 characters; `EntityIsDead` without an allocation per call.
    - Left as they are, with a comment: the undefined behaviour of `SV_inPVS` and of a portal area in `AAS_PointReachabilityAreaIndex`, and `QGL_ReadDepth` without `WEBGL_depth_texture`.
    - The user compared screenshots of q3dm17 and found the fire of the medallion far brighter than in the asm.js build: the framebuffer had an alpha channel, the window of C has none (see "Video"). Measured on the same view (average R, G, B of the fire): asm.js 114, 42, 5; the port before 174, 67, 5; after 115, 41, 3.
    - The user asked to edit their own profile, `~/Downloads/q3config.cfg`, so the energy cell of the railgun is not red: its `color1` 4 and `color2` 5 became 7.
    - Choosing `pak0.pk3` to `pak8.pk3` in reverse order failed: the page took the first pk3 only, `pak8.pk3`. The page now gives every pk3 to `embedQuake3` (`gameFiles`), and the engine sorts them by name as C does. A key of the page saves the profile (`downloadProfileFileQuake3`, the fourth page function): Ctrl+P at first, as in the asm.js page, then Ctrl+1 at the user's request (see 18).
    - The loading screen of a map stayed frozen: C loads the cgame in one call, and the browser showed only the end. The asm.js build fixed it with Asyncify (the user's commit 2e60d283). The port loads in steps instead (see "Main loop", and "Map loading in steps" in `PORTING.md`). Verified with a screencast: every loading screen reaches the browser, and single player with bots, `vid_restart`, `snd_restart`, `map_restart`, `devmap`, and demo recording and playback still work.

17. Three larger parts of the same review were done by three agents, each tested against C or the asm.js build, then joined. All are in "Deliberate differences from ioq3" of `PORTING.md` where they are not plain C:

    - Sound: the OpenAL backend (`qal.js`, `snd_openal.js`), the default as in the asm.js build (see "Sound"). Measured with analysers: the levels of local, distant, left and right sounds, `s_volume`, `s_alGain`, the mute and the page switch match the expected values within 1e-6; the Web Audio nodes are the same as in the asm.js build; the videos of the full game play their sound; `s_useOpenAL 0` still selects the DMA backend; 60 frames per second on q3dm17 with 4 bots in both.
    - The C library: the engine's `atoi`, `atof`, `strtod`, `rand` and the floats of `Q_sprintf` are musl's (`Q_FormatFloat` replaced `Q_ToFixed`), each module has `bg_lib.js`, `COM_ParseExt` and `Cmd_TokenizeString2` read signed chars, `Com_Filter` and `Com_FilterPath` are plain C (`FS_ListFilteredFiles` uses `Com_FilterPath`), `Com_RandomBytes` reads `crypto.getRandomValues`, and `R_NoiseInit` uses the engine's `rand`. Results under "Against the C code".
    - Input: `sdl_input.js` follows SDL2 under Emscripten (see "Input"). The same keys and mouse moves, sent to both builds in headless Chrome, gave the same 125 key events (scancode, keycode, modifiers, Quake key), the same typed text, and the same yaws but one; the only difference in the keys is Ctrl+3, which the page stops on purpose. The yaw that differs, -170 there and -169 here, comes from `viewpos`, which prints the angle cut to an integer: in the asm.js build the QVM interpreter converts floats to integers with `Q_ftol`, which rounds there (see the open items).
    - After joining: the tools as in "Tools", and in headless Chrome the menus, the console, q3dm1 with a bot and every weapon (also with the ES5 library only), pk3 files in reverse order with a profile and Ctrl+P, the loading screens, `vid_restart`, `snd_restart`, `map_restart`, `devmap`, demos, and the tests of the three agents, all with a clean console.

18. The second review by 5 agents (engine, client with sound and input, renderer, cgame with ui, qagame with the bot AI and botlib), told about every deliberate difference, found no bug in normal play with the data of id, and these differences from C, all fixed at the user's request. All are in "Deliberate differences from ioq3" of `PORTING.md` where they are not plain C:

    - A resize of the window changed the resolution even with `r_allowResize` 0 (the user's profile has it): the canvas now keeps the size of the mode (see "Video").
    - The Graphics menu offered 3 aspect ratios instead of the 12 of C: `SpinControl_Init` stopped at the first empty name.
    - OpenAL: a sound with entity loops but no master source threw a TypeError in `S_AL_SrcUpdate` (C reads `srcList[-1]`).
    - The renderer truncated where C calls `ri.ftol`, which is `lrintf` (rounding) in a build that is neither x86 nor x86-64, like the asm.js build: `Q_ftol` rounds as the asm.js build does, at the user's choice.
    - `autoexec.cfg` and `q3config.cfg` inside a pk3 were run; C reads them only from the folders.
    - The names inside a pk3 kept their case; C makes them lower case. Cvar, command and file names now fold case with `Q_strlwr` (ASCII only), not `toLowerCase`.
    - qagame compared three entity string fields with "" where C checks for NULL (`G_FindTeams`, `G_PickTarget`).
    - Small ones: the command `cvar_modified`, the messages of `unset` and `toggle`, the warning of `Cvar_WriteVariables` for a line too long, the "and new flags" of `Cvar_Register`, the cut of `Cmd_Args_Sanitize`, the command list as the linked list of C (`cmdlist` in its order, a command used moves to the front), a 0 byte that ends a text (`FS_ReadFileText`, `MSG_WriteStringMax`), the loopback buffer that grows for a long packet, the buffers of `UI_SPLevelMenu_MenuDraw`, `ArenaServers_LoadFavorites` and `Controls_DrawPlayer`, the signed char of `UI_DrawString2`, and the comment of `FixRenderCommandList`.
    - What passed against compiled C with no difference: the bot characters at 8 skill levels, the item and weapon weights and all the chat (610,000 lines); more than 2,500 images of the demo and of the full game, in every format; the RoQ player and the DMA mixer, frame by frame. The emulation of OpenGL, measured on the screen, behaves like OpenGL. The five renderer sections whose review the reboot had cut (`tr_surface`, `tr_shade`, `tr_backend`, `tr_cmds`, `tr_init`) were reviewed.
    - Verified in headless Chrome, with a clean console: the user's profile keeps 800x600 through resizes, and with `r_allowResize` 1 the game follows the window; an `autoexec.cfg` and a `q3config.cfg` in a pk3 are not run; `dir` and `fdir` list the names of a pk3 in lower case, and a name in any case is found; `cmdlist`, `cvar_modified`, `unset` and `toggle` as in C; `Q_ftol` matched `lrintf` of C on 300,000 floats. Then the tests of history items 16 and 17 again.
    - At the user's request the page saves the profile with Ctrl+1 instead of Ctrl+P (see "The page").
    - The user found textures far too bright after changing the resolution from 800x600 to 2048x1536 in the menu (the emblem of the floor of q3dm1, whose lightmap stage blends with `GL_ONE_MINUS_DST_ALPHA`), but not when the game started at 2048x1536. The clear that sets the alpha of the new framebuffer to 1 (`QGL_CreateFramebuffer`) was limited by the scissor box of the old size, which the WebGL context keeps through `vid_restart`, so the alpha stayed 0 outside the old 800x600. That clear now turns the scissor test off. Verified in headless Chrome: after 800x600 to 2048x1536 the alpha reads 255 everywhere, and the emblem looks the same at every size.

19. The user reported that the barrel of the machinegun kept turning after Restart Arena when it was firing as the menu opened. It turned for a second (`COAST_TIME` of `CG_MachinegunSpinAngle`), the same in the asm.js build: C's `CG_MapRestart` does not clear the weapon state. The user wanted it fixed anyway: `CG_MapRestart` now clears it (`CG_ClearWeaponState`, see "Asked for by the user" in `PORTING.md`). Verified in headless Chrome with the user's steps (fire with the mouse, Escape while firing, RESTART ARENA, YES): before the fix the barrel turned for about 870 ms after the restart, as in the asm.js build; after it the barrel keeps one angle from the first frame.

20. The user reported that ADD BOTS and REMOVE BOTS of the in-game menu did nothing in Multiplayer (CREATE) and in Skirmish (SINGLE PLAYER, CUSTOM), in the asm.js build too: ACCEPT and DELETE seemed to do nothing. In C they only queue `addbot` or `clientkick` and stay in the menu; while a menu is open the game is paused (`cl_paused`, one human player), so the bot joined or left only when the player went back to the game. ACCEPT and DELETE now go back to the game (`UI_ForceMenuOff`, see "Asked for by the user" in `PORTING.md`). Verified in headless Chrome with the full game and the user's profile, through the menus with the mouse, in both modes: two bots added one after the other ("connected", then "entered the game" a second later) and one removed ("was kicked"); DELETE with an empty list stays in the menu, as in C. In single player games the two items stay greyed out, as in C.

21. At the user's request the page has the parameter `?lrusso` of the asm.js page, which loads the profile embedded in the page, here `~/Downloads/q3config.cfg` (see "The page"). The function that returns it is at the top level of the script, since ES5 has no function declarations inside a block. Verified in headless Chrome, with a clean console: `?demo&lrusso` and `?lrusso` with a chosen pk3 load it (name Leo); `?demo` and a pk3 without `?lrusso` have no profile; `?lrusso` with a pk3 and another `.cfg` uses the chosen one.

22. At the user's request the game uses WebGL 2, and WebGL 1 where the browser has no WebGL 2, as the asm.js build does (see "Video"). Verified in headless Chrome, with a clean console: with WebGL 2 the context is a `WebGL2RenderingContext`, the depth texture reads depth, and 800x600 to 2048x1536 and back works with the alpha at 255 everywhere; the same with WebGL 1 forced. A demo recorded once and played with `timedemo 1` gave the same pixels with WebGL 2 and with WebGL 1 in frames 20, 40, 60 and 80. With WebGL 2 and the ES5 library only: the logo video of the full game, q3dm17 with a bot and every weapon, `screenshot` and `vid_restart`.

23. The user asked for 10 agents to find how to remove the `[Violation] 'requestAnimationFrame' handler took Nms` messages of Chrome, without any difference the player could notice. Each agent took one area (an inventory, the start, the server, the module starts, the world, images, shaders, WebGL, sound and files, and the duplicates), tested its patch against the project and wrote a report; their patches were joined and tested together. All are in `PORTING.md` ("Map loading in steps", "Startup in parts", "A browser instead of a window", "Performance only"):

    - In steps or parts: the start (`Com_RunPart`), the server part of a map (`SV_SpawnServer`, `G_InitGame`), the restart of the renderer and the UI (also after an error), the world (`RE_LoadWorldMap`), the game media and the sounds of the cgame.
    - Faster, with the same results: the GL error read once a frame (the user chose this, the safe option, over removing the read), the GLSL programs compiled while the game starts, the shader text looked up in its hash table only, the inflater, the JPEG decoder, the huffman trees, `R_BytesToString`, the map kept after it is inflated, `FS_TouchFile`, the MD4 checksum, and smaller ones.
    - The screen of the map name before the world (`CG_LoadingString(cgs.mapname)`) is not drawn: the browser never showed it before, and with the world in steps it would have stayed there. The user asked for "graphics" to stay on the screen, as before.
    - A step that draws a loading screen ends the frame: with faster steps, several screens fell in one frame and the browser showed fewer item screens than before. Now every item screen is shown, one frame each.
    - Verified in headless Chrome, with a clean console in every run: the measurements in "Main loop"; the same log in a session of 5,500 frames, but for the bot kills, which depend on time; the same pixels as before in frames 20, 40, 60 and 80 of a demo played with `timedemo 1`, with WebGL 2 and with WebGL 1; every loading screen of q3dm1, q3dm17 and `vid_restart` shown in order, the same as before but the map name; with the ES5 library only, `spmap q3dm1` with a bot, `map_restart`, `addbot`, `devmap q3dm17` with every weapon, `screenshot`, `vid_restart`, a demo that does not exist (back to the menu), `disconnect` and maps after both. `check.js --load`, acorn, Prettier and ESLint as in "Tools".
    - Not changed: the frame of `vid_restart` and `snd_restart`, and several new player models at once (see the open items).

## Open items / not verified

- The 4 page names that ESLint reports in `Quake3.htm` (see "Tools").
- The QVM interpreter of the asm.js build converts every float to an integer with `Q_ftol` (`OP_CVFI`, `vm_interpreted.c`), which is `lrintf` there and rounds; the modules of the port truncate, as a native x86 build does. On 2026-12-20 the user chose to keep the truncation of ioq3 on a PC: do not change it.
- Not tested by the agent: Safari, Firefox, phones and touch screens. The user tests by hand.
- Two of the pointer lock commits (see "The user's ioq3 commits").
- `vid_restart` and `snd_restart` still take one frame of about 40 to 53 ms, so Chrome can still report them: they restart the renderer, the UI and the first step of the cgame together. Splitting that frame would show the black canvas that `GLimp_SetMode` presents. On 2026-12-21 the user chose to leave it as it is: do not change it.
- The first start after Chrome is opened can show one message too: `new AudioContext()` (`SNDDMA_CreateContext`, from `S_Init` in the part `CL_StartHunkUsersEnd`) takes about 75 ms the first time in a browser process, 2 ms after that. Before the start in parts, `S_Init` ran in the handler that called `embedQuake3`, not in a frame. On 2026-12-21 the user chose to leave it as it is: do not change it.
- Several new player models in one frame (three `addbot` in one command, typed in the console) still take one frame of about 35 to 60 ms, as in C (`CG_LoadDeferredPlayers` loads every deferred client at once). The game's own menus add one bot at a time, and the bots of Skirmish and Multiplayer load with the map.
- Found in the review and left as they are, at the user's choice (none changes the game: no module prints with `%e` or `%g`, and the scans read the numbers of the game data the same way): the modules print with the engine's `Q_sprintf`, where a QVM uses the `vsnprintf` of `bg_lib.c` (`%e` and `%g` like `%f`, at most 9 decimals); `G_ScanNumbers` and `BotAI_ScanNumbers` follow libc, not the `sscanf` of `bg_lib.c`; `AAS_ScanDoubles` and `R_ScanFloats` parse with `parseFloat`; `PS_ReadWhiteSpace` (`l_script.js`) and `Field_CompleteCommand` do not read signed chars.
- Input, not like the asm.js build on purpose: the lock is asked for at the next event of the user, not from the frame; the lock is kept on `vid_restart`; touch only starts the sound; a hidden tab sets `com_minimized`.
