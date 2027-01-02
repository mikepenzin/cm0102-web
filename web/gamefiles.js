// The programs of the game folder that the game in the browser never opens: the editor, the picture tools and the GDI build (the
// runtime looks only for cm0102.exe, src/recomp_rt/win/main.c), and Cpuinf32.dll (it loads no library but KERNEL32,
// src/recomp_rt/win/kernel32.c, LoadLibraryA). The one list of them: the server leaves them out of files.json and only serves
// them to a page that asks (server.mjs inventory, unlisted), and the page starts without one that an older list names (loader.js). Reports of 2, 5 and
// 28 December 2026: a network that blocks .exe and .dll downloads stopped the start on them.
export const unusedFile = (path) => /^(cm0102_GDI\.exe|piced\.exe|piccfg\.exe|Data\/cpuinf32\.dll|Editor\/.+)$/i.test(path);
