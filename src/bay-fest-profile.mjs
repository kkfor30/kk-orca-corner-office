import * as T from '../assets/vendor/three.mjs'
const tau = 2 * Math.PI
// A revolved profile with individual control of each rim. Keep the back surface
// too: the cabin balloons fall through both floors and can be seen from below.
export function lathe(n, profile, paint) {
  const v = [],
    colors = [],
    index = []
  for (const [j, [y, r, tint]] of profile.entries()) {
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n,
        x = Math.sin(a),
        z = Math.cos(a)
      const vertex = [r * x, y, r * z]
      const c = new T.Color(tint)
      paint?.(vertex, c, x, z, i, j)
      v.push(...vertex)
      colors.push(c.r, c.g, c.b)
      if (!j) continue
      const p = (j - 1) * n + i,
        q = (j - 1) * n + ((i + 1) % n)
      if (profile[j - 1][1]) index.push(p, q, p + n)
      if (r) index.push(p + n, q, q + n)
    }
  }
  const g = new T.BufferGeometry()
  g.setIndex(index)
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  g.setAttribute('uv', new T.BufferAttribute(new Float32Array((v.length / 3) * 2), 2))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return g
}
