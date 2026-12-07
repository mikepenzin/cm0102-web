// The engine's file system, as far as the sync reads and writes it.
export function memFS() {
  const files = new Map();
  const node = (path) => { const f = files.get(path); if (!f) throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' }); return f; };
  return {
    files,
    readFile(path, opts) { const b = node(path).bytes; return opts?.encoding === 'utf8' ? Buffer.from(b).toString('utf8') : b; },
    writeFile(path, data) { files.set(path, { bytes: typeof data === 'string' ? new TextEncoder().encode(data) : data, mtime: Date.now() }); },
    stat(path) { const f = node(path); return { size: f.bytes.length, mtime: new Date(f.mtime), mode: 1 }; },
    isFile: () => true,
    lookupPath(path) { const f = node(path); return { node: { contents: f.bytes, usedBytes: f.bytes.length } }; },
    readdir(dir) { return [...files.keys()].filter((p) => p.startsWith(`${dir}/`) && !p.slice(dir.length + 1).includes('/')).map((p) => p.slice(dir.length + 1)); },
    utime(path, a, m) { node(path).mtime = m; },
    unlink(path) { files.delete(path); },
    rename(from, to) { files.set(to, node(from)); files.delete(from); },
  };
}
