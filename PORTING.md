# Porting conventions

Quake3JS is a hand-written ES5 translation of the ioq3 source code (engine and game modules). This file lists the rules every part of the port follows, so that the engine and the modules fit together and the JavaScript can be read side by side with the C source.

## Goals

The game runs 100% offline in one page (Quake3.htm). The only input is the PK3 file the player selects; no game data is part of the project and nothing is fetched from the network. There is no multiplayer and no network code: the local server and the client talk through the in-memory loopback, like a single player game in ioq3.

Everything is vanilla ES5 JavaScript with no dependencies. Browser APIs newer than 2015 are used only behind feature detection.

## Layout

The project is two files, both written by hand:

- `Quake3.htm` is the page: it loads `Quake3.js` from its folder, lets the user choose the pk3 files and a profile (or reads `DEMO.pk3` next to it with `?demo`; `?lrusso` adds the user's profile, embedded in the page) and starts the game with `embedQuake3`. Once the game shows (`cbStarted`), it keeps the screen on with a screen wake lock (`startWakeLock`, where the browser has `navigator.wakeLock`), asked for again when the browser releases it.
- `Quake3.js` is the whole game in one script. All its code is inside one function, so that only the four functions of the page (`embedQuake3`, `requestEmulatorFullscreenQuake3`, `toggleSoundQuake3` and `downloadProfileFileQuake3`) reach `window`.

The port was written one JavaScript file per C file, with the same base name (`sv_main.c` became `sv_main.js`). Each of those files is a section of `Quake3.js`, which starts with a line like `//### server/sv_main.js ###`. The GPL header of the C file is kept. Functions, globals, constants and struct fields keep their C names, and the code keeps the C order and comments where they help.

- The `qcommon/`, `server/`, `client/`, `renderer/`, `botlib/` and `sys/` sections are the engine. They share the scope of the function, like the C globals. `sys/` is the browser side, in place of `code/sys` and `code/sdl`: input, sound output, the WebGL context, the main loop and the page interface (`sys/sys_main.js`).
- The game modules come after the engine, each one after a line `//### module <name> ###`: qagame (the `game/` sections), cgame (`cgame/`) and ui (`q3_ui/`). Each module is a factory function, `Q3_Module_<name>`, registered with `Q3_RegisterModule`, so a module has private globals exactly like a separate C binary. The engine creates a fresh instance on every VM_Create (`vm.js`), which resets every module global like reloading the DLL does.
- The ui module also holds `ui/ui_syscalls.js`, which C keeps in `code/ui` and compiles into q3_ui.
- The `bg_*.js` sections are in both the qagame and the cgame modules (and `bg_public.js` and `bg_misc.js` in the ui module too), like C compiles them into each binary. They are copies: a change to one of them must be made to every copy. `game/bg_lib.js` (the `srand`, `rand`, `random`, `crandom`, `atof` and `atoi` that a QVM gets from `bg_lib.c`) is in all three modules.
- The public headers that both sides use (`g_public.js`, `cg_public.js`, `ui_public.js`, `tr_types.js`, `keycodes.js` and the botlib headers) are engine sections, so the modules see them too.

The rules for the sections:

- A C header with a .c file of the same name goes at the top of that section. A header without one gets its own section (`g_local.h` becomes `g_local.js`, `bg_local.h` becomes `bg_local.js`).
- A global is declared only in the section of the C file that defines it, not where it is declared `extern`.
- C `static` variables and functions are top-level declarations too. When two sections of the same scope (the engine, or one module) have a `static` with the same name, the JS ones get a prefix after their file or module (`static int lastlevel` in two files becomes `wi_lastlevel`), with a comment `// was "static int lastlevel" in C`.
- Code that runs while the script loads (top-level `var x = new foo_t()`) may only use what the sections before it define; functions can be used before their declaration.
- The engine cannot see `bg_public.js`: only the modules have it, and their declarations would hide the engine ones. The few values of `bg_public.h` the engine needs are copied with a prefix (`SV_CS_WARMUP`, `SV_GT_SINGLE_PLAYER` in `server.js`).
- Network-only code is left out with a `// JS:` comment, since the only clients are the local player (loopback) and bots: master servers, the authorize server, bans, VoIP, LEGACY_PROTOCOL, IPv6, downloads of pk3 files and pure checksums of pk3 files.
- Every intended difference from C gets a `// JS:` comment that gives the reason.

## Style

ES5 only, the language and the library (no Promise, Object.assign, typed array `slice` or `fill`...). `Q_fill` replaces `fill`, and `Q_fround` and `Q_imul` use `Math.fround` and `Math.imul` only when the browser has them. Everything in English.

The code is formatted with Prettier: 2 spaces, no semicolons, `printWidth` 85, `trailingComma: "es5"`. Write it already in that format.

It must pass ESLint with these rules: `no-undef`, `no-unused-vars` (also arguments), `no-shadow`, `no-tabs`, `no-unused-expressions`, function declarations only, one variable per `var`, no `++` or `--` except a lone `i++` in a `for` update, no `+=` (write `x = x + y`), braces on every block, double quotes, no arrow functions, template literals or destructuring, no `console`. Also `===` and `!==`, and `var` declarations at the top of the function.

- A false positive of `tools/check.js` is marked like one of ESLint: a bare `// eslint-disable-next-line` on the line before.
- A `console` line is preceded by a bare `// eslint-disable-next-line`.
- An argument that is not used starts with `_` (`function NET_Sleep(_msec) {}`); a catch parameter that is not used is called `err`.
- A C definition that is never used stays, preceded by `// eslint-disable-next-line no-unused-vars`. A C name that hides another one stays, preceded by `// eslint-disable-next-line no-shadow` (for example the Com_Printf and Com_Error of each module).
- `Quake3.js` has one `"use strict"`, at its top. A section never adds another: in the middle of the code it would be a stray expression.
- Nothing is stored between visits: no localStorage, sessionStorage, IndexedDB or cookies. Files the game writes (q3config.cfg, ...) live in memory while the page is open.

## Types

- `int`: a JavaScript number kept integral. A float converted to int in C becomes `(x) | 0` (truncation toward zero). Integer division becomes `(a / b) | 0`. `unsigned` math uses `>>> 0`. Multiplications that can exceed 2^53 use `Q_imul`.
- `byte`, `short`, `signed char` fields are masked where C would wrap: `& 255`, `(x << 16) >> 16`, `(x << 24) >> 24`.
- `float`: a JavaScript number (double). No float emulation; `Q_fround` only where a value must match its 32-bit form (see "Deliberate differences from ioq3"). `Q_rsqrt` keeps the bit trick of C on a `Float32Array` and an `Int32Array` that share one word, so it gives the same approximation as the game.
- `qboolean`: `true` / `false`. Never compare it with `=== 1`. Convert with `? 1 : 0` where C stores it in an int that is sent or used in arithmetic.
- Enums and `#define` constants: `var NAME = value;`. Macros become functions.
- `vec3_t`, `vec4_t` and fixed small arrays: plain arrays (`[0, 0, 0]`). Large numeric buffers: typed arrays.
- Strings: JavaScript strings, one character per byte (codes 0 to 255). A `char buf[size]` output parameter becomes a return value. Truncation to the buffer size is kept only where it changes behavior (Q_strncpyz returns the truncated string).
- `rand()` and `srand()` of the engine (q_shared.js) are those of musl, the C library of the asm.js build, and `Com_InitRand` seeds them as C does. Each game module has the generator of `game/bg_lib.c` instead, in its own `bg_lib.js` section, like a QVM: a new instance (VM_Create) starts it again. The `int *seed` of Q_rand, Q_random and Q_crandom is a one element array (`var seed = [value]`).
- `qsort` becomes `Array.prototype.sort` with the same comparison function.
- `atoi`, `atof` and `strtod` of the engine (q_shared.js) are those of musl: white space, a sign, then the longest number (with an exponent, hexadecimal, `inf` or `nan`), 0 when there is none; `atoi` wraps on overflow like the int of the wasm build. The modules have the `atoi` and `atof` of `bg_lib.c` (no exponent, the 32-bit floats of a QVM).

## Structs and pointers

- A struct is a constructor that builds a zero filled object: `new entityState_t()`. Nested structs and arrays are allocated in the constructor.
- Struct assignment and `memcpy` become `name_copy(src, dst)` (source first, like VectorCopy). `memset(&x, 0, sizeof(x))` becomes `name_clear(x)`. Never write `a = b` for a struct value: that aliases the object.
- Arrays of structs are arrays of objects allocated once. A pointer to an element is the object itself; pointer arithmetic becomes an index. Where C computes `ptr - array`, use a field that holds the index (for example `ent.s.number` once it is valid) or keep the index next to the object.
- `int *` and `float *` output parameters become return values; several outputs become a returned object or an array argument that the callee fills.
- Where C computes an index from a pointer (`ent - g_entities`, `cl - level.clients`), the objects of that array get a JavaScript-only field `index`, set once when the array is built and kept by the `_clear` function.
- Function pointers are function references.
- Hunk, zone and G_Alloc allocations become ordinary objects and arrays.

## Module interface

The modules call the engine directly; there are no syscall numbers. Each `trap_*` function in `g_syscalls.js`, `cg_syscalls.js` and `ui_syscalls.js` calls the engine function that the matching case of SV_GameSystemCalls, CL_CgameSystemCalls or CL_UISystemCalls calls in C, passing JavaScript values instead of VM pointers. These three files are the contract between the engine and the modules: the comment of a trap says what it returns when that differs from C. The arguments keep the C order, and outputs change like this:

- A char buffer and its size are dropped and the string is returned (`trap_Argv(n)`, `trap_GetConfigstring(num)`). When C also returns a status, the trap returns null where C returns qfalse (`trap_GetEntityToken()`), unless its comment says otherwise.
- `int *` and `float *` outputs are dropped and the value is returned; several outputs come back as one object (`trap_FS_FOpenFile(qpath, mode)` returns `{ handle, length }`).
- Structs, vectors and arrays are still passed, and the engine fills them (`trap_Trace(results, ...)`, `trap_GetSnapshot(n, snapshot)`).
- The size of a struct (`sizeofGEntity_t`) is not passed. `trap_FS_GetFileList(path, extension, bufsize)` returns an array of names (those that fit in bufsize bytes, like C). `trap_FS_Read(len, f)` returns the bytes as a string.

The factories of the modules are inside the function of the engine, so a module sees the engine's names, but its own declarations hide them. Every module defines Com*Printf and Com_Error for the bg*\* and q_shared code; that is why the traps print and raise errors with `VM_Com_Printf` and `VM_Com_Error` (vm.js), which no module hides.

The engine calls a module through the object its factory returns: `VM_Call(vm, command, arg0, arg1, ...)` calls `vmMain(command, arg0, arg1, ...)` with the same command numbers as C (GAME_INIT, CG_DRAW_ACTIVE_FRAME, UI_REFRESH, ...). qboolean arguments are passed as booleans. vmMain returns what C returns, a pointer as a JavaScript value: GAME_CLIENT_CONNECT returns the text of the refusal or null. Two exceptions: CG_INIT returns 1 while the cgame is still loading the map, and the JavaScript-only command CG_INIT_STEP runs its next step; GAME_INIT returns 1 while qagame still loads the bots, and the JavaScript-only command GAME_INIT_STEP (`g_public.js`) runs its next step (see "Map loading in steps").

Game entities: `trap_LocateGameData(gEnts, numGEntities, gClients)` gives the engine the game's arrays. A game entity object has `s` (entityState_t) and `r` (entityShared_t) like sharedEntity_t, and a game client object starts with `ps` (playerState_t). SV_GentityNum returns the entity object and SV_GameClientNum the `ps` of the client object.

The botlib keeps the import and export tables of C: `botlib.js` lists the functions of botlib_import_t and the botlib_export_t functions whose JavaScript signature differs from C.

## Deliberate differences from ioq3

These are not porting errors: each one is intended, and has a `// JS:` comment in the code that gives the reason. A review of the port against the C code must not report them as differences to fix, and an agent must not "correct" them back to C. Many come from the user's asm.js build of ioq3 (`~/Downloads/GitHub/Quake3`), the reference for how the game must behave in a browser.

### Taken from the user's asm.js build

- `r_mode` defaults to 4, 800x600 (`tr_init.js`; ioq3 has -2).
- The context is WebGL 2, or WebGL 1 where the browser has no WebGL 2 (`GLimp_CreateContext`), as in the asm.js build (its Emscripten flags `MIN_WEBGL_VERSION=1` and `MAX_WEBGL_VERSION=2`). `qgl.js` draws the same picture on both: GLSL ES 1.00 shaders, the limits of WebGL 1 on textures kept on WebGL 2, and only the 32 bit indexes and the depth texture taken from WebGL 2 without their WebGL 1 extensions.
- `color1` and `color2` default to 7, white (`cl_main.js`; ioq3 has 4 and 5), and so does the `color2` of bots (`G_AddBot`, `g_bot.js`; ioq3 has 5). The asm.js build runs the old qagame of the pk3, which ignores those keys, so its energy cell of the railgun and its rails are white.
- Mouse motion is scaled by the size of the canvas (800x600) over its size on the page, with the fractions kept (`IN_OnMouseMove`, `sdl_input.js`), as SDL2 does under Emscripten.
- `sdl_input.js` follows the SDL2 of Emscripten in its listeners: the keycode from `keyCode` (`emscripten_keycode_table`), the scancode from `code`, the text from `keypress`; SDL's keyboard and mouse state; only the mouse buttons 0 to 2; the absolute motion of a free pointer; the click that locks the pointer again given to the game; the GUI keys as `K_SUPER` (not an `__APPLE__` build). Its differences from Emscripten: the Ctrl+V keydown is left to the browser, so pasting works; the lock is asked for only while the page handles an event of the user (Emscripten also asks from the frame), and it is kept on `vid_restart`.
- The mouse wheel adds up its movement and sends whole steps only (one per 100 pixels, 3 lines or 1/80 of a page), as SDL2 does under Emscripten.
- `R_FindShader` (`tr_shader.js`) uses `lightningBolt` when the pk3 has no `lightningBoltNew` (the user's commit 76c6b600, which ioq3 applied to renderergl2 only).
- From the user's other commits: the builtin list of resolutions (`GLimp_DetectAvailableModes`), Fullscreen locked Off in the Graphics menu (`ui_video.js`), no CD key check, the brightness control not greyed out.
- The loading screen of a map shows each part it loads (see "Map loading in steps").
- The sound runs through OpenAL by default (`s_useOpenAL` 1, as in ioq3): `snd_openal.js` translates `snd_openal.c`, and `qal.js` translates the OpenAL of Emscripten (`libopenal.js`) for the calls `snd_openal.c` makes, so `s_info` shows the vendor Emscripten and the renderer WebAudio, and the sources are panned and attenuated by Web Audio as in the asm.js build. `s_useOpenAL 0` and `snd_restart` select the DMA backend (`snd_dma.js`, `snd_mix.js`, `sdl_snd.js`). The differences of `qal.js` from Emscripten: it shares the `AudioContext` of `sdl_snd.js`; before the first user gesture its objects run on the clock of the page, keep their samples, and are attached to the `AudioContext` made by that gesture (`QAL_UserGesture`); a gain node carries the sound switch of the page; only the calls of `snd_openal.c` are there. Like Emscripten, `qalcDestroyContext` refuses the current context, so each `snd_restart` leaves an empty context with its timer of 25 ms.
- The C library of the engine is that of the asm.js build (musl): `atoi`, `atof`, `strtod`, `rand` and `srand` (see "Types"), and the floats of `Q_sprintf` (`%f`, `%e`, `%g` as musl's printf prints them, from the exact value of the double, ties to even). `Sys_RandomBytes` (`common.js`) reads `crypto.getRandomValues`, as the Emscripten build reads `/dev/urandom`, for `Com_InitRand` and the qport.
- The game modules get from `bg_lib.js` what a QVM gets from `bg_lib.c` (the asm.js build runs QVMs): `rand`, `srand`, `random`, `crandom`, `atof` and `atoi`.
- `Q_ftol` (`q_shared.js`), the `ri.ftol` of the renderer, rounds to the nearest integer, halfway cases to even, as `lrintf` does in a build that is neither x86 nor x86-64 (the asm.js build, wasm32); the x86 builds of ioq3 truncate. It is used where C calls `ri.ftol`: `R_ComputeLOD`, the packed ambient light of `R_SetupEntityLighting`, `RB_CalcWaveColor`, `RB_CalcDiffuseColor`, the sky (`tr_sky.js`) and `ProjectDlightTexture`. It matched the `lrintf` of C on 300,000 floats. The float to integer casts of the game modules truncate, as in a native build.

### A browser instead of a window

- The renderer draws into a framebuffer, which `GLimp_EndFrame` copies to the canvas through the gamma ramp of `GLimp_SetGamma`. Brightness (`r_gamma`) works; overbright is never on, as C turns it off in a window and `glConfig.isFullscreen` is always false.
- The alpha of that framebuffer is cleared to 1 and never written (`QGL_CreateFramebuffer`, `qglColorMask`, `QGL_ReapplyState`): the window of C has no alpha channel, so blends with `GL_DST_ALPHA` or `GL_ONE_MINUS_DST_ALPHA` see 1. Without it the fire of q3dm17's medallion was far too bright. That clear turns the scissor test off, since the WebGL context lives through `vid_restart` with the scissor box of the old size (a larger mode had alpha 0 outside the old one).
- The generated vertex shaders declare `invariant gl_Position` (`QGL_BuildProgram`), so the stages of a shader, drawn by different programs with the depth test `GL_EQUAL`, get the same depth, as OpenGL guarantees.
- `qgl.js` emulates the OpenGL 1.x calls of renderergl1, and behaves like OpenGL where C relies on it: `qglMultiTexCoord2fARB` with the targets 0 and 1 (`R_ArrayElementDiscrete`, `r_primitives 3`) is ignored with `GL_INVALID_ENUM`. `QGL_ReadDepth` can read nothing without `WEBGL_depth_texture`, so every depth is 1 there (flares show through walls with `r_flares 1`, whose default is 0).
- `com_maxfps`: where C sleeps, `Com_Frame` returns false until it is time, with `Com_TimeVal` and the bias of C. Its default stays 0 (the browser sets the pace).
- The pk3 files and the profile come from the page (`FS_AddSourceFile`, `FS_SetHomeFile`, the options `gameFiles` and `profileFile` of `embedQuake3`), and `FS_AddGameDirectory` reads the pk3 files sorted by name, as C does with a folder. Files the game writes stay in memory. `downloadProfileFileQuake3` gives the player the profile as a file: `Quake3.htm` calls it with Ctrl+1 (the asm.js page with Ctrl+P; the user chose Ctrl+1).
- The window is the canvas, which the CSS of the page stretches over its element. As `SDL_WINDOW_RESIZABLE` in C, `r_allowResize` 1 makes the game follow the size of the element (`glimp_resizable`, set by `GLimp_SetMode`; `IN_OnResize`); with 0, its default, the canvas keeps the size of the mode (800x600) and is stretched.
- With `r_ignoreGLErrors` 1 (its default), `GL_CheckErrors` and the end of `R_Init` do not ask WebGL for its error. They take the error the emulation found (`QGL_GetErrorAtPresent`), and `QGL_Present` reads the WebGL error once, at the end of that frame. In WebGL `getError` waits until the GPU process has run every command sent before it, and `Upload32` calls `GL_CheckErrors` after each image: those waits were a third of the frames that load a map, and 12 to 15 ms of the frame of `vid_restart`. C reads the error there only to drop it (`R_Init` prints it), and WebGL never reported one in the game. A WebGL error, if one ever happened, would stay for the next read, like the error flags of GL. With `r_ignoreGLErrors 0` it is C.

### Map loading in steps

C loads a map in one call: `CL_InitCGame` calls `CG_Init`, which updates the loading screen (`trap_UpdateScreen`) for each part it loads, but a browser shows the canvas only after the code returns, so it would show the last screen only. The asm.js build waits in `SDL_GL_SwapWindow` for the browser (Asyncify). The port does this instead:

- `CG_Init` (cgame) runs in steps. Where C calls `CG_LoadingString`, `CG_LoadingItem` or `CG_LoadingClient`, a step ends and sets `cg_initStep` to the next one: `CG_Init`, `CG_InitCollisionMap`, `CG_InitSounds`, `CG_InitSoundsEnd`, `CG_RegisterGraphics`, `CG_RegisterWorld`, the `CG_RegisterWorldParts` steps, `CG_RegisterGameMedia` to `CG_RegisterGameMedia5`, one `CG_RegisterNextItem` per item, `CG_RegisterGraphicsEnd`, `CG_InitClients`, `CG_RegisterClients`, one `CG_RegisterNextClient` per client, and `CG_InitEnd`. The C code is the same, in the same order, cut at those points.
- Three long parts that draw nothing are cut where C draws no screen, so that no frame runs too long. Each took a whole frame: the world up to 0.6 s, the game media 75 ms, the sounds 35 ms.
  - `CG_RegisterSounds` is cut in two after the footsteps: `CG_RegisterSoundsEnd` registers the rest, in the step `CG_InitSoundsEnd`.
  - The game media is cut into five steps (`CG_RegisterGameMedia` to `CG_RegisterGameMedia5`) at fixed points of the C function.
  - The renderer loads the world in parts (`RE_LoadWorldMap`, `tr_bsp.js`). It does the part of C up to the lumps and returns true. Each call of `LoadWorldStep` (refexport_t, JavaScript only; `trap_R_LoadWorldMapStep` in cgame) loads the next part in the order of C, a lump, one lightmap (`R_LoadLightmap`) or one surface (`R_LoadSurface`), and returns true while there is another. A `CG_RegisterWorldParts` step loads parts for `CG_WORLD_PARTS_MSEC` (16 ms, a frame at 60 Hz: a shorter step would leave the rest of the frame unused and make the loading slower).
- C draws the name of the map (`CG_LoadingString(cgs.mapname)`) before it loads the world. The browser never showed that screen: the world loaded in the same frame, and the next screen replaced it. With the world in parts it would stay on the screen while the world loads. At the user's request `CG_RegisterGraphics` sets the text without drawing it, so the "graphics" screen stays there while the world loads, as before.
- A step that drew a loading screen ends the frame (`CL_InitCGameStep` compares `scr_drawn`, which `SCR_UpdateScreen` counts, and sets `com_suspendedYield`). So the browser shows every screen the cgame draws, as in the asm.js build, where each `trap_UpdateScreen` waits for the browser. Without it, steps shorter than `COM_SUSPENDED_MSEC` drew several screens in one frame, and the browser showed only the last one.
- `vmMain`: CG_INIT runs the first step and returns 1 while there is another; CG_INIT_STEP (`cg_public.js`, JavaScript only) runs the next one.
- `CL_InitCGame(then)` returns after the first step; `CL_InitCGameStep` runs the next ones, and `CL_InitCGameDone` does the rest of the C function, then calls `then`: what the caller does after `CL_InitCGame` in C (`CL_DownloadsCompleteDone`, the end of `CL_DownloadsComplete`; `CL_SendPureChecksums` for `CL_Vid_Restart_f`).
- `com_suspended` (`common.js`) holds the next step. While it is set, `Com_Frame` runs only it, for `COM_SUSPENDED_MSEC` (10 ms) a frame, and returns, so the browser shows the last screen it drew. Nothing else runs meanwhile, as in the asm.js build: when it gets set, `Com_EventLoop` returns (the other packets wait), `Cbuf_Execute` stops (the other commands wait), `Com_Frame` ends that frame, `CL_DownloadsComplete` does not load twice and the loop of `CL_PlayDemo_f` stops. An error clears it (`Com_Frame`), as the longjmp of C leaves the stack.
- The renderer and the UI start in steps too, so that no frame starts them all (it took 70 to 90 ms). `CL_DownloadsComplete` does `CL_ClearMemory`, then `CL_StartHunkUsersInSteps` (`cl_main.js`) runs three steps, each of which can end a frame:

  - it starts the renderer (`CL_StartHunkUsers(true)`);
  - it starts the sound and the UI (a second call, as `CL_StartHunkUsers(false)` does);
  - it runs `CL_DownloadsCompleteCGame`, the rest of the C function, which starts the cgame.

  C does it all in one call, but draws nothing until the first loading screen of the cgame, so the browser shows the connection screen until then, as before. `CL_DownloadsCompleteCGame` sets `com_suspendedYield`, which ends the frame after the first step of the cgame, as before, so that its first loading screen is still shown.

- After an error that does not end the game (`ERR_DROP`, `ERR_DISCONNECT`...), `Com_Error` does `CL_ClearMemory`. `Com_Frame` leaves the renderer and the UI of its `CL_FlushMemory` to the next frames (`com_errorStartHunkUsers`, `Com_ErrorStartHunkUsers`), which run with `com_errorEntered` set, as inside `Com_Error` in C.
- `vid_restart` (and `snd_restart`, which calls it) still starts the renderer, the UI and the first step of the cgame in one frame: `GLimp_SetMode` clears the canvas to black and shows it (`SDL_GL_SwapWindow`), so a frame that ended after it would show black until the first loading screen.
- `SV_SpawnServer` (`sv_init.js`) runs in steps too, so that no frame runs a whole server load (80 to 110 ms). The steps are:

  - the C function up to `FS_Restart`;
  - `SV_SpawnServerPrefetchMap`, then `SV_SpawnServerLoadMap` (`CM_LoadMap` to `SS_LOADING`);
  - `SV_SpawnServerPrefetchAAS`, then `SV_SpawnServerInitGame`, then one `SV_SpawnServerInitGameStep` per step of `G_InitGame`;
  - `SV_SpawnServerSettle` (the 3 frames and the baselines), `SV_SpawnServerClients` (one step per connected client) and `SV_SpawnServerEnd`.

  The steps run one after the other until a frame has run them for `SV_SPAWN_MSEC` (20 ms); the next one then waits in `com_suspended`.

- `G_InitGame` (qagame) leaves `BotAISetup`, `BotAILoadMap` and `G_InitBots` with the rest of the function as steps (`g_initStep`). `SV_RestartGameProgs` (`map_restart`) runs them at once (`SV_InitGameSteps`).
- The server steps wait for the next frames only when `Com_Frame` runs the command (`com_frameCommands`). That frame stops after the command (`Com_FrameRest`), and `SV_SpawnServerEnd` runs the rest of it (`Com_ResumeFrame`): the rest of the command buffer, `SV_Frame`, the events and `CL_Frame`, as C goes on with its frame after the command. So the frames after a map load are the frames of C. `SV_Map_f` sets `sv_cheats` once the map is loaded (`SV_MapCheat`). Called from elsewhere (rcon, `nextdemo`), the steps run at once.
- `FS_PrefetchFile` (`files.js`, JavaScript only) inflates the BSP and the AAS file of the map in a step of their own, before the step that reads them, and `FS_ReadFile` takes that data instead of inflating it again. It does nothing else: `FS_ReadFile` still finds, references, counts and prints the file, and reports a broken file, which is not read ahead.

### Startup in parts

C runs `Com_Init` in one go before its first frame, and the first frame makes the huffman trees of the messages (`MSG_Init` calls `MSG_initHuffman`). Here that was a task of about 90 ms and a frame of about 190 ms, and Chrome reported the frame. The port does this instead:

- `main` sets `com_initParts` (`common.js`) and runs `Com_Init`. The functions that take long, and what their callers do after them, are given to `Com_RunPart` (`ri.RunPart` in the renderer):
  - `R_Init` runs up to `InitOpenGL`, then gives `InitOpenGL`, `R_InitImages`, `R_InitShaders` (which gives `CreateExternalShaders`) and `R_InitEnd` (the rest of `R_Init`);
  - `RE_BeginRegistration`, `CL_InitRenderer` (`CL_InitRendererEnd`), `CL_StartHunkUsers` (`CL_StartHunkUsersEnd`: the sound and the ui) and `Com_Init` (`Com_InitEnd`) give the rest of their code;
  - `main` then gives `NET_Init`, and `MSG_initHuffmanInParts`, which gives one part per byte value of `msg_hData`.
- Each part goes after the part that runs now and after the parts this one gave before, so the parts run in the order of C. The C code is the same, cut at those points.
- `Sys_LoopFrame` runs the parts (`Com_RunInitParts`), for `COM_SUSPENDED_MSEC` (10 ms) a frame; a part given with `alone` (`R_InitImages`, `R_InitShaders`, `CL_StartHunkUsersEnd`) starts a frame. Nothing else runs until they are done (input waits in its queue, as between two frames). Then the first `Com_Frame` draws the first frame, and `cbStarted` is called after it, as before. The pause of the window (`blur`) pauses the parts too.
- At any other time (`vid_restart`, `CL_FlushMemory`...) `com_initParts` is null and `Com_RunPart` runs the part at once, as C. `Com_Error` sets it to null, so nothing more of the start runs, and an error at startup is shown as before ("Error during initialization").

### Undefined behaviour of C made defined

- `SV_inPVS` and `SV_inPVSIgnorePortals`: a point in a wall (cluster -1) makes C read the byte before the PVS; here that point is not visible.
- `AAS_PointReachabilityAreaIndex` with a point in a portal area: C reads out of bounds, the port throws. qagame only calls it with NULL.
- `R_GetTag` with a negative frame: C reads before the tags, the port does not find the tag.
- `R_StitchPatches` reads one past the end of `widthLodError` in C; the port uses 0.
- `NET_CompareBaseAdrMask` with a bad address type prints and returns false (C falls through); `SV_Map_f` returns when there is no map name (C's check of the pointer never fires).
- `SV_ClipMoveToEntities` checks for the entity -1, with which the botlib traces (C reads before the array of entities; the bots of q3dm7 and q3dm17 crashed without the check).
- A broken pk3 entry is a fatal "Corrupted pk3 file" error: the inflater refuses truncated data instead of reading past it.
- `S_AL_SrcUpdate` (`snd_openal.js`): a sound whose loops count in `loopActiveCnt` but set no master makes C read `srcList[-1]`; the port asks OpenAL about source 0, which is no source, so OpenAL answers `AL_INVALID_NAME` and C's warning is printed.
- `NET_SendLoopPacket`: a packet longer than `MAX_PACKETLEN` overflows the loopback buffer in C; here the buffer of that slot grows.
- `FixRenderCommandList` (`tr_shader.js`): when a shader is made while the draw surfaces of a frame are queued, C rebuilds their sort keys with the entity number not shifted by `QSORT_REFENTITYNUM_SHIFT`, so it lands in the fog and dlight bits (the world, 1023, gives fog 31), and C reads past `tr.world->fogs` for that frame. Here `tr.world.fogs[fogNum]` was undefined and `RB_CalcFogTexCoords` threw an "Internal error" that stopped the game, for example when the HUD drew a power-up icon that the map had not precached with the railgun in view. The port shifts it, as `R_AddDrawSurf` composes the key: every surface keeps its entity, fog and dlight.

### Precision

- Floats are doubles (see "Types"), and the float literals of C (`MIN_WALK_NORMAL` 0.7f, `OVERCLIP` 1.001f, `bobmove` 0.4f and 0.3f, the 0.1f of `CG_DamageFeedback`) are doubles too, with a note. The server and the client use the same values; a differential test of Pmove against C built with `-Dfloat=double` matched on more than 300,000 steps. The server keeps its `playerState_t` in doubles and `msg.js` sends 32-bit floats, so the client predicts from a state about 1e-5 units away from the server's: with `cg_showmiss 1`, "prediction error" is printed at almost every snapshot (C prints nothing in a local game), always far under the 0.1 of a "Prediction miss". It changed no event in about 39,000 commands checked on 2026-12-22, and rounding the server's state to 32 bits did not change the sounds or the events.
- `Q_fround` is used where the 32-bit result matters: `msg.js`; `AAS_BoxOnPlaneSide2` with `AAS_FloatDotProduct` (which areas a box touching a plane is linked to: with it, the area links match the C botlib on every map of the demo); `R_SetColorMappings` (`i/255.0f` and `1.0f/g`); `S_Base_RawSamples` (the step through the samples of a video); the bit trick of `Q_rsqrt`.
- `refEntity_t.shaderRGBA` and `polyVert_t.modulate` are `Uint8Array`, so a float stored by cgame is cut to a byte as in C.

### Strings

- `Com_sprintf` drops its size (C cuts the text and prints a warning). The cut is kept where it changes something: the paths of player models and skins to `MAX_QPATH` (`cg_players.js`), the message of `BotCheckConsoleMessages` to `MAX_MESSAGE_SIZE`, `Q_strncpyz` where C copies into a buffer (the name and the title of `UI_SPLevelMenu_MenuDraw`, the favorites of `ArenaServers_LoadFavorites`, the model of `Controls_DrawPlayer`).
- Names are compared without case as C does, with `Q_strlwr` and `Q_stricmp` (ASCII only, like `tolower` of C), never `toLowerCase`, which also changes letters above 127: the names of cvars, commands and files, and the names inside a pk3, which are lower case as `FS_LoadZipFile` of C makes them.
- A text read from a file, or written by `MSG_WriteStringMax`, ends at its first 0 byte, as a C string (`FS_ReadFileText`, `MSG_WriteStringMax`).
- A list that C ends with a NULL pointer ends with `null` or `undefined` here, and an empty string is an item of it (`SpinControl_Init`: the empty names of the aspect ratios of the Graphics menu).
- The string fields of game entities (`classname`, `target`, `targetname`, `team`, `message`, `model2`...) are null where C has a NULL pointer, and qagame compares them with null (`G_Find`, `G_UseTargets`, the spawn functions): an empty value in the map gives "", which is not NULL in C either.
- `char` is signed in the wasm build and in a QVM, so a byte from 128 to 255 is negative where C compares it with `' '`: `COM_ParseExt`, `Cmd_TokenizeString2` and the `atoi` and `atof` of `bg_lib.js` take it for white space, as C does, and `UI_DrawString2` (q3_ui) gets a negative row of the font for it. `Cmd_TokenizeString2` cuts its text at a 0, where a C string ends.

### Asked for by the user

These differ from ioq3 and from the asm.js build too:

- `CG_MapRestart` (`cg_servercmds.js`) clears the weapon state of the player (`cg.predictedPlayerEntity`) and of every entity with `CG_ClearWeaponState`: the barrel of the machinegun, the lightning and the flash of the railgun, as a new map leaves them. C keeps that state ("we really should clear more parts of cg here"), so after Restart Arena the barrel of a machinegun that was firing kept turning for a second (`COAST_TIME` of `CG_MachinegunSpinAngle`).
- ACCEPT of the Add Bots menu (`UI_AddBotsMenu_FightEvent`, `ui_addbots.js`) and DELETE of the Remove Bots menu (`UI_RemoveBotsMenu_DeleteEvent`, `ui_removebots.js`) go back to the game (`UI_ForceMenuOff`) after their command (`addbot`, `clientkick`). C stays in the menu, where the game is paused (`cl_paused`, with one human player the server runs no frames), so nothing changed on the screen until the player left the menus, and the buttons seemed not to work. DELETE with an empty list stays in the menu, as C (it asks to kick the client 0, the player, and the server refuses).
- `EV_FALL_MEDIUM` (`CG_EntityEvent`, `cg_event.js`) sets the `painTime` of the player's own entity, as C does for `EV_FALL_FAR` ("don't play a pain sound right after this"). C plays `*pain100_1.wav` for the predicted landing, and then, 1 to 3 frames later (16 to 67 ms, until the next snapshot of the server), `CG_CheckLocalSounds` plays a second pain sound for the 5 points of health the fall took (`*pain75_1.wav` and lower under 75 health). The OpenAL backend, the default, plays both over each other, so a fall was heard twice when they were more than about 30 ms apart; the DMA backend drops the same sound on the same entity within 50 ms, so it doubled only at 50 ms or more. The asm.js build does the same as C (measured: two starts in 60 of 60 falls). Other players are not changed: the server already holds back their `EV_PAIN` after a fall. Without prediction (demo playback, `cg_nopredict`, following another player), `CG_CheckLocalSounds` runs before the event in the same frame, and both still start together, as in C.

### Performance only

These give the same results as C:

- Arrays that C keeps on the stack are made once instead of on every call (`R_ChopPolyBehindPlane`, `R_MarkFragments`, `EntityIsDead`, `CG_ImpactMark`, the nodes that `Huff_increment` fixes up on the way back, the `invplane` of `CM_PlaneEqual`), and `Com_EventLoop` has one buffer per depth of call (C has one on the stack of each call).
- `MSG_initHuffman` gives the updates of `msg_hData` to the compressor only and makes the decompressor a copy of it (`Huff_Copy`), node for node. C gives both the same updates, so the trees are the same (compared in full, slots and counters included), in less than half the time.
- `FindShaderInShaderText` (`tr_shader.js`) looks for a name only in the hash table of the shader text. The scan of the whole text that C does next reads the same names as the loop that filled the table, and `Q_stricmp` and the hash fold the same letters, so it can only find what the table has; it took 20 to 110 ms of each map load, and about 3 ms for each 2D picture of the menus without a shader. The scan is kept for a name that holds a 0, where `Q_stricmp` stops and the hash does not.
- `SkipBracedSection` and `COM_Compress` (`q_shared.js`) read the text in place, without a string for each token or character; `Q_stricmp` returns 0 at once for the same string; `R_BytesToString` gives the typed array itself to `String.fromCharCode.apply`, without copying it to an Array first.
- `FS_ReadFile` (`files.js`) keeps the bytes of the last map (`.bsp`) it inflated from a pk3: the server (`CM_LoadMap`) and then the renderer (`RE_LoadWorldMap`) read the same map when it loads, and `vid_restart` reads it again. Each read gets its own copy, so the map is inflated once.
- `FS_TouchFile` (`files.js`, for `SV_TouchFile`) does what the `FS_FOpenFileRead` and `FS_FCloseFile` of C do without inflating the file: the port's `FS_FOpenFileRead` inflated `cgame.qvm` and `ui.qvm` on every map load, which C does not read there. A broken entry of those files is no longer reported at map load.
- The inflater (`inflate.js`, which takes the place of zlib) reads its bits without closures, keeps the decode loop in two small functions (`Inflate_Codes`, `Inflate_SlowSymbol`), leaves out the checks for the end of the input away from it, makes its tables in two levels and reuses their arrays. Every input gives the same bytes and the same errors as before (all the entries of `DEMO.pk3`, and 480,000 damaged, truncated and random streams); it is 15 to 19% faster in Chrome.
- The JPEG decoder (`jpeg.js`) keeps the bit buffer in locals and writes out the common case of its macros, as C does with `BITREAD_STATE_VARS`; `jpeg_idct_islow` and `jpeg_idct_16x16` have their two passes written out; a component that needs no horizontal expansion is not copied before the colour conversion. `jpeg_idct_16x16` also takes the shortcut of `jpeg_idct_islow` for a column or a row whose AC terms are all zero, which gives the same outputs. It is 14% faster; every image of `DEMO.pk3`, 1,500 damaged JPEG files (the same pixels, warnings and errors) and 200,000 random blocks gave the same results as before.
- `R_MipMap` (`tr_image.js`) advances its offsets like the two pointers of C, and `QGL_ConvertPixels` (`qgl.js`) has a loop of its own for RGBA to RGB.
- `mdfour64` (`md4.js`) writes out the macros `ROUND1` to `ROUND3` as the preprocessor expands them: the checksum of the BSP in `CM_LoadMap` took 19 ms, now about 5.
- `qalBufferData` (`qal.js`) reads 16 bit samples through an `Int16Array` view of their bytes where that gives the values of `S_ReadShort` (a little-endian machine, bytes at an even offset, `AL_CanReadShorts`).
- `QGL_Init` starts the programs of the 4 states the renderer draws the game data with, with and without the clip plane (`QGL_EARLY_PROGRAMS`), so that the GPU process compiles them while the game starts, and not in the first frame that draws with them (about 50 ms each when the browser does not have them in its cache). With `KHR_parallel_shader_compile`, `QGL_Present` reads one finished program per frame, without waiting. Any other state is compiled the first time it is drawn, as before.

### The asm.js build is not ioq3 everywhere

When comparing with the asm.js build: it runs renderergl2 (the port renderergl1), the cgame and ui of the user's ioq3 build, and the old qagame of the pk3. A difference in the picture or a game rule may come from those, not from the port. Its QVMs print with the `vsnprintf` of `bg_lib.c` (`%e` and `%g` like `%f`), where the modules of the port use `Q_sprintf`.

## Printing

In the engine, Com_Printf, Com_DPrintf and Com_Error take the finished text: the caller builds it with `+` or `Q_sprintf` (a name read from a file can hold a `%`, so it never goes into a format). The botlib import function `Print(type, text)` takes finished text too.

In the game modules, the printf-like functions keep their C arguments: `G_Printf("%i teams\n", n)`, `CG_Error(fmt, ...)`, `Com_Printf` of the module. They build the text with `Q_sprintf.apply(null, arguments)` and pass it to their trap. `va` and `Com_sprintf` are `Q_sprintf`, which returns the text (C fills a buffer).

## Errors

Com_Error throws a Q3Error. The frame loop catches drops and disconnects like the C longjmp does; fatal errors stop the engine. Code that C guards with `setjmp` uses try / catch.

## Testing

A port is checked against the C source: the same C files are compiled with stubs into a test program, both sides run seeded random inputs, and the outputs are compared. The C program is built with `-Dfloat=double`, so that both sides compute with doubles and the outputs must match exactly (the collision model matches on every trace of the four maps of the demo). The functions of the C library are compared with musl's own source (and `bg_lib.c` with its float math), built with `-fsigned-char`. Game data for tests comes from the user's own PK3 and is never added to the project.

Code that needs a browser (WebGL, Web Audio, input) is tested in headless Chrome: the installed Chrome started with `--headless=new` and a scratch `--user-data-dir`, from test pages kept outside the project.

Every change to `Quake3.js` is formatted with Prettier (`node tools/prettier fix`), checked with ESLint (`node tools/eslint`), and checked for ES5 with `node tools/check.js --load` (acorn in ES5 mode, the library after ES5, and a run with the ES5 library only).
