import * as T from '/assets/vendor/three.mjs'

async function sizeSheet(icon) {
  const image = new Image()
  image.src = 'data:image/webp;base64,' + icon
  await image.decode()

  const sizes = [128, 64, 34, 24]
  const column = 156, row = 176, header = 40
  const sheet = document.createElement('canvas')
  sheet.width = column * sizes.length
  sheet.height = header + row * 2
  const ctx = sheet.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, sheet.width, header)
  ctx.textAlign = 'center'
  ctx.font = '600 14px system-ui, sans-serif'
  ctx.fillStyle = '#243447'
  sizes.forEach((size, index) => ctx.fillText(size + ' px', column * (index + 0.5), 25))

  for (const [index, [bg, fg, label]] of [
    ['#edf2f6', '#243447', '浅色背景'],
    ['#1c2736', '#e9eef3', '深色背景'],
  ].entries()) {
    const top = header + row * index
    ctx.fillStyle = bg
    ctx.fillRect(0, top, sheet.width, row)
    ctx.fillStyle = fg
    ctx.textAlign = 'left'
    ctx.font = '13px system-ui, sans-serif'
    ctx.fillText(label, 14, top + 20)
    sizes.forEach((size, index) => {
      ctx.drawImage(image, (index + 0.5) * column - size / 2, top + 98 - size / 2, size, size)
    })
  }
  return sheet.toDataURL('image/png').split(',')[1]
}

export async function tokenArt(arrays, oldAtlas, count, slot) {
  const side = 128
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  renderer.setSize(side, side)
  const scene = new T.Scene()
  scene.add(new T.HemisphereLight('#fff8e8', '#9cacc2', 2))
  const sun = new T.DirectionalLight('#fff4de', 2.4)
  sun.position.set(-3, 5, 4)
  scene.add(sun)
  const camera = new T.OrthographicCamera(-0.7, 0.7, 0.7, -0.7, 0.1, 20)
  const geo = new T.BufferGeometry()
  for (const [key, values] of Object.entries(arrays)) geo.setAttribute(key, new T.Float32BufferAttribute(values, 3))
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.08 })
  scene.add(new T.Mesh(geo, material))
  const art = size => {
    camera.zoom = size
    camera.position.set(2.4, 2.2, 4.7)
    camera.lookAt(0, 0.51, 0)
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
  }
  const encode = canvas => canvas.toDataURL('image/webp', 0.95).split(',')[1]
  try {
    art(0.92)
    const icon = encode(renderer.domElement)
    art(0.85)
    const tile = encode(renderer.domElement)
    const source = new Image()
    source.src = 'data:image/webp;base64,' + oldAtlas
    await source.decode()
    if (source.width !== side * (count + 1) || source.height !== side) throw Error('Source overview.webp does not match the catalog order and tile dimensions.')
    const atlas = document.createElement('canvas')
    const appended = slot === count
    atlas.width = source.width + (appended ? side : 0)
    atlas.height = side
    const ctx = atlas.getContext('2d')
    ctx.drawImage(source, 0, 0)
    if (appended) ctx.drawImage(source, count * side, 0, side, side, (count + 1) * side, 0, side, side)
    ctx.clearRect(slot * side, 0, side, side)
    ctx.drawImage(renderer.domElement, slot * side, 0)
    const atlasWebP = encode(atlas)
    return { icon, tile, atlas: atlasWebP, sizes: await sizeSheet(icon) }
  } finally {
    geo.dispose()
    material.dispose()
    renderer.dispose()
  }
}
