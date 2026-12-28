// The community build uses only JS. Collapse short edges, retaining original
// vertices, colours and joints. Only the index buffer changes. Unlike rounding
// positions to a grid, this cannot weld separate eyelids or fingers together.
function reduce(indices, xyz, target, attributes, width, weights, locked) {
  if (indices.length <= target) return [indices]
  const n = xyz.length / 3
  const parent = new Uint32Array(n)
  const lon = new Float32Array(indices.length)
  const edges = new Uint32Array(indices.length)
  let count = 0
  for (let i = 0; i < n; i++) parent[i] = i
  function root(i) {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]]
    return i
  }
  // Interior edges appear in both directions. Keep a single candidate.
  for (let e = 0; e < indices.length; e++) {
    const a = indices[e], b = indices[e % 3 === 2 ? e - 2 : e + 1]
    if (a >= b || (locked?.[a] && locked?.[b])) continue
    let length = 0, detail = 0
    for (let k = 0; k < 3; k++) length += (xyz[a*3+k] - xyz[b*3+k]) ** 2
    for (let k = 0; k < width; k++) detail += ((attributes[a*width+k]-attributes[b*width+k])*weights[k]) ** 2
    lon[e] = length * (1 + 24 * detail)
    edges[count++] = e
  }
  edges.subarray(0,count).sort((a,b) => lon[a]-lon[b])
  const out = new Uint32Array(indices.length)
  const size = new Uint32Array(n).fill(1)
  let cursor = 0, remaining = indices.length
  // Most collapses remove two triangles. Recount for open boundaries and
  // duplicate faces before selecting more. Avoid a couple of tiny end passes.
  while (remaining > target && cursor < count) {
    let budget = Math.ceil((remaining-target)/6)
    while (budget && cursor < count) {
      const e = edges[cursor++]
      let a = root(indices[e]), b = root(indices[e % 3 === 2 ? e-2 : e+1])
      if (a === b || (locked?.[a] && locked?.[b])) continue
      if (locked?.[b] || (!locked?.[a] && size[b] > size[a])) [a,b] = [b,a]
      parent[b] = a
      size[a] += size[b]
      budget--
    }
    remaining = 0
    for (let i = 0; i < indices.length; i+=3) {
      const a = root(indices[i]), b = root(indices[i+1]), c = root(indices[i+2])
      if (a === b || b === c || c === a) continue
      out[remaining++] = a
      out[remaining++] = b
      out[remaining++] = c
    }
  }
  return [remaining ? out.slice(0,remaining) : indices]
}

// The renderer only requests packed XYZ positions (stride three).
export const MeshoptSimplifier = {
  ready: Promise.resolve(),
  simplify: (i,v,_stride,target) => reduce(i,v,target,null,0),
  simplifySloppy: (i,v,_stride,lock,target) => reduce(i,v,target,null,0,null,lock),
  simplifyWithAttributes: (i,v,_stride,a,width,weights,lock,target) => reduce(i,v,target,a,width,weights,lock),
}
