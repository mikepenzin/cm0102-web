// What in the page still holds an object, for the browser checks: out of a heap snapshot (CDP, Chromium only), which the
// browser takes after a full collection. Runtime.queryObjects is no measure of it: on a slow machine it counts objects that
// nothing holds any more (CI, 23 December 2026: seconds after Close, with no such object in the snapshot).
// className: of the object's class. Gives for each one that can be reached from the page the shortest way to it, the holder
// nearest to the object first; [] when nothing holds one.
export async function holdersOf(cdp, className) {
  const parts = [], add = (e) => parts.push(e.chunk);
  cdp.on('HeapProfiler.addHeapSnapshotChunk', add);
  await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
  cdp.off('HeapProfiler.addHeapSnapshotChunk', add);
  const { snapshot: { meta }, nodes, edges, strings } = JSON.parse(parts.join(''));
  const N = meta.node_fields.length, E = meta.edge_fields.length, count = nodes.length / N;
  const [type, name, edgeCount] = ['type', 'name', 'edge_count'].map((f) => meta.node_fields.indexOf(f));
  const [kind, label, target] = ['type', 'name_or_index', 'to_node'].map((f) => meta.edge_fields.indexOf(f));
  const KINDS = meta.edge_types[kind], TYPES = meta.node_types[type];
  const first = new Int32Array(count + 1);
  for (let i = 0; i < count; i++) first[i + 1] = first[i] + nodes[i * N + edgeCount];
  const from = new Int32Array(count).fill(-1), by = new Int32Array(count), queue = [0];
  from[0] = 0;
  for (let q = 0; q < queue.length; q++) {                 // breadth first, so each object's way is the shortest
    for (let e = first[queue[q]]; e < first[queue[q] + 1]; e++) {
      const to = edges[e * E + target] / N;
      if (from[to] >= 0 || KINDS[edges[e * E + kind]] === 'weak') continue;
      from[to] = queue[q]; by[to] = e; queue.push(to);
    }
  }
  const nodeName = (i) => strings[nodes[i * N + name]];
  const edgeName = (e) => (['element', 'hidden'].includes(KINDS[edges[e * E + kind]]) ? `[${edges[e * E + label]}]` : strings[edges[e * E + label]]);
  const ways = [];
  for (const i of queue) {
    if (nodeName(i) !== className || TYPES[nodes[i * N + type]] !== 'object') continue;
    const way = [];
    for (let k = i; k !== 0 && way.length < 12; k = from[k]) way.push(`${edgeName(by[k])} of ${nodeName(from[k]).slice(0, 60)}`);
    ways.push(way.join(' < '));
  }
  return ways;
}
