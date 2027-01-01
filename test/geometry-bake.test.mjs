import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../assets/vendor/three.mjs'
import { bake, mesh } from '../src/geometry.mjs'

test('baking shared rounded boxes preserves transformed corners and custom vertex data', () => {
  const group = new T.Group()
  const source = new T.RoundedBoxGeometry(2, 1, 3, 1, 0.1)
  const count = source.attributes.position.count
  source.setAttribute('tag', new T.BufferAttribute(Uint8Array.from({ length: count }, (_, i) => i), 1, true))
  source.setAttribute('color', source.attributes.normal.clone())
  source.morphAttributes.position = [source.attributes.position.clone()]
  source.morphTargetsRelative = true
  const original = source.clone()
  const a = mesh(group, source, '#ff0000', -1, 2, 0)
  const b = mesh(group, source, '#00ff00', 3, 0, -2)
  a.rotation.y = 0.7
  b.scale.set(2, 1, 0.5)
  group.updateMatrixWorld()
  const expected = T.mergeGeometries([a, b].map(o => original.clone().applyMatrix4(o.matrixWorld)))
  bake(group)
  assert.equal(group.children.length, 1)
  const { geometry } = group.children[0]
  for (const key of Object.keys(expected.attributes)) {
    assert.deepEqual(geometry.attributes[key].array, expected.attributes[key].array)
    assert.deepEqual(source.attributes[key].array, original.attributes[key].array)
  }
  assert.equal(geometry.attributes.tag.normalized, true)
  assert.equal(geometry.morphTargetsRelative, true)
  assert.deepEqual(geometry.morphAttributes.position[0].array, expected.morphAttributes.position[0].array)
})

test('a lone baked box retains its type and draw range while loose siblings keep the source', () => {
  const group = new T.Group()
  const source = new T.RoundedBoxGeometry(1, 2, 3, 1, 0.1)
  source.setDrawRange(3, 12)
  const loose = mesh(group, source, '#ffffff', 0, 0, 0)
  loose.userData.loose = true
  mesh(group, source, '#ffffff', 1, 0, 0)
  bake(group)
  assert.equal(group.children[0], loose)
  const { geometry } = group.children[1]
  assert.ok(geometry instanceof T.RoundedBoxGeometry)
  assert.deepEqual(geometry.parameters, source.parameters)
  assert.deepEqual(geometry.drawRange, source.drawRange)
  assert.notEqual(geometry.attributes.position.array.buffer, loose.geometry.attributes.position.array.buffer)
})
