// Who holds a SaveGame: the shortest ways from the roots, out of a heap snapshot taken over CDP.
export async function holders(cdp) {
  const parts = [], add = (e) => parts.push(e.chunk);
  cdp.on('HeapProfiler.addHeapSnapshotChunk', add);
  await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
  cdp.off('HeapProfiler.addHeapSnapshotChunk', add);
  const s = JSON.parse(parts.join('')), { node_fields: nf, node_types: nt, edge_fields: ef, edge_types: et } = s.snapshot.meta;
  const N = nf.length, E = ef.length, name = nf.indexOf('name'), type = nf.indexOf('type'), count = nf.indexOf('edge_count');
  const eType = ef.indexOf('type'), eName = ef.indexOf('name_or_index'), eTo = ef.indexOf('to_node'), n = s.nodes.length / N;
  const first = new Int32Array(n + 1);
  for (let i = 0; i < n; i++) first[i + 1] = first[i] + s.nodes[i * N + count];
  const from = new Int32Array(n).fill(-1), via = new Int32Array(n), queue = [0];
  from[0] = 0;
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q];
    for (let e = first[i]; e < first[i + 1]; e++) {
      if (et[eType][s.edges[e * E + eType]] === 'weak') continue;
      const to = s.edges[e * E + eTo] / N;
      if (from[to] < 0) { from[to] = i; via[to] = e; queue.push(to); }
    }
  }
  const what = (i) => `${nt[type][s.nodes[i * N + type]]} ${s.strings[s.nodes[i * N + name]]}`.slice(0, 90), edge = (e) => { const k = et[eType][s.edges[e * E + eType]], v = s.edges[e * E + eName]; return k === 'element' || k === 'hidden' ? `[${v}]` : s.strings[v]; };
  const out = [];
  for (let i = 0; i < n; i++) {
    if (what(i) !== 'object SaveGame') continue;
    const way = [];
    for (let k = i; k !== 0 && from[k] >= 0 && way.length < 40; k = from[k]) way.push(`${edge(via[k])} ← ${what(from[k])}`);
    // Everything that points at it, weak ones too.
    const near = [];
    for (let k = 0; k < n && near.length < 25; k++) for (let e = first[k]; e < first[k + 1]; e++) if (s.edges[e * E + eTo] / N === i) near.push(`${et[eType][s.edges[e * E + eType]]} ${edge(e)} of ${what(k)}${from[k] < 0 ? ' (no way from the roots)' : ''}`);
    out.push(`${way.length ? way.join('\n        ') : 'no strong way'}\n      DIRECT:\n        ${near.join('\n        ')}`);
  }
  return out.length ? out : ['no SaveGame in the snapshot'];
}
