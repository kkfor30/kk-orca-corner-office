// The sky and its reflection share a texture at the tide line. It is occluded
// by the same quays, boats and rocks as the rest of the channel.
import * as T from '../assets/vendor/three.mjs'
import { mesh } from './geometry.mjs'
import { noise, tau } from './bay-fest.mjs'

const night = {
  cny: ['#371c39', '#eb7151', '#423b65', '#20204b', '#100f2a', '#a7a7e7'],
  newyear: ['#030b28', '#153978', '#102359', '#071738', '#040b22', '#f3c764'],
  christmas: ['#061439', '#174792', '#19619a', '#0f3263', '#071537', '#7ae4ff'],
  halloween: ['#170d32', '#613689', '#292451', '#10424c', '#061228', '#4cffe6'],
}
const day = {
  cny: ['#83b8de', '#ffe3ca', '#668eb9', '#365888', '#273b65', '#d5efff'],
  newyear: ['#418bdc', '#bde6fc', '#57a4d3', '#2365a9', '#153c78', '#f9f6da'],
  christmas: ['#4189ce', '#cef8ff', '#7cd7ed', '#3899ca', '#1e67a0', '#ecfdff'],
  halloween: ['#666784', '#c4bbcf', '#729e9f', '#3b7679', '#224059', '#c3efe3'],
}
const dusk = {
  cny: ['#834873', '#ffa26b', '#675784', '#333665', '#1c2143', '#ffd1a7'],
  newyear: ['#465798', '#ffbd6e', '#4f72a3', '#173779', '#0c1d49', '#ffcd79'],
  christmas: ['#394981', '#e4a2b3', '#78a9d7', '#356891', '#162e5f', '#ffc8cb'],
  halloween: ['#482b66', '#ed8256', '#676284', '#235b61', '#141f38', '#ffc7a4'],
}
export function paintChannel({ w, h, room, theme }) {
  const fest = theme.festival
  const daylight = !theme.evening
  const palette = daylight ? day : theme.dark ? night : dusk
  const sheet = document.createElement('canvas')
  const margin = fest === 'christmas' ? 0.855 : fest === 'halloween' ? 0.44 : 0.68
  const density = Math.min(1, 4096 / (w * (1 + 2 * margin)))
  sheet.width = w * density * (1 + margin * 2)
  sheet.height = h * density * (1 + margin * 2)
  // A one-off texture upload reads back every pixel. Rasterise these small
  // gradients on the CPU instead of flushing thousands of queued GPU draws.
  let ctx = sheet.getContext('2d', { willReadFrequently: true })
  let lunar
  ctx.scale(density, density)
  ctx.translate(w * margin, h * margin)
  const [a, b, c, d, e, ripple] = palette[fest]
  const gradient = ctx.createLinearGradient(0, 0, 0, h)
  const edge = 0.234
  for (const [k, color] of [
    [0, a],
    [edge, b],
    [edge + 0.117, c],
    [0.675, d],
    [1, e],
  ])
    gradient.addColorStop(k, color)
  ctx.fillStyle = gradient
  ctx.fillRect(-margin * w, -margin * h, w * (1 + margin * 2), h * (1 + margin * 2))
  function glow(x, y, rx, ry, color, alpha) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(rx, ry)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, color)
    g.addColorStop(0.36, color + '92')
    g.addColorStop(1, color + '00')
    ctx.globalAlpha = alpha
    ctx.fillStyle = g
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
  function stroke(x, y, X, Y, width, tint, alpha) {
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.strokeStyle = tint
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(X, Y)
    ctx.stroke()
    ctx.restore()
  }
  function reflect(x, y, width, height, color, alpha = 0.6) {
    if (daylight) {
      // Cool, narrow contact shadows keep the hulls grounded without lit lamps at noon.
      glow(x, y, width * 0.57, height * 0.18, '#102947', 0.32)
      return
    }
    if (!theme.dark) alpha *= 0.55
    glow(x, y + height * 0.32, width * 0.93, height, color, alpha * 0.31)
    const n = Math.max(7, Math.floor(height * 0.42))
    for (let i = 0; i < n; i++) {
      const t = i / n,
        f = 1 - t * 0.85
      const k = x + width * ((noise(i * 3.1 + y) - 0.5) * (0.15 + t * 0.78) + 0.093 * Math.sin(i * 2.3))
      const v = y + t * height
      const r = width * (0.07 + 0.26 * noise(i + y)) * f
      stroke(k - r, v, k + r, v, 1.38, color, alpha * f * (0.21 + 0.79 * noise(i)))
      if (i % 3 === 0) stroke(k - r * 0.68, v, k + r * 0.62, v, 0.88, '#fff8c0', alpha * f * 0.71)
    }
  }
  function aurora() {
    // Add the three curtains in one sky strip. Creating a CanvasGradient for
    // every half pixel queued over 22,000 paints before the first GPU upload.
    const row = Math.floor((margin - 0.22) * h * density)
    const band = ctx.getImageData(0, row, sheet.width, Math.ceil(0.64 * h * density))
    const pixels = band.data
    const stride = band.width * 4
    for (const [j, [red, green, blue]] of [[118,104,181],[88,200,237],[114,219,191]].entries()) {
      const brightest = Math.max(red, green, blue)
      for (let i = 0; i < w * 2 * (1 + 2 * margin); i++) {
        const t = i / (2 * w) - margin
        const crest =
          0.51 +
          0.21 * Math.sin(t * 8.1 + j * 1.57) +
          0.085 * Math.sin(t * 14.5 + j * 5) +
          0.026 * Math.sin(t * 24.2)
        const y = (crest + (j - 1) * 0.13) * edge * h
        const r =
          h *
          edge *
          (0.526 +
            0.061 * noise(Math.floor(i / 6)) +
            0.059 * Math.sin(i * 0.069) +
            0.103 * Math.sin(t * 21.3))
        const opacity =
          (0.6 + 0.4 * Math.cos(14 * t + j * 4)) *
          (0.8 + 0.2 * noise(i)) *
          (daylight ? 0.31 : theme.dark ? 0.58 : 0.41)
        const top = (margin*h + y - r)*density - row
        const height = (r + 0.102*h)*density
        const invHeight = 1 / height
        const left = i*0.5*density, right = left + 0.55*density
        for (let x = Math.floor(left); x < Math.min(right, band.width); x++) {
          const gain = opacity * (Math.min(right,x+1) - Math.max(left,x)) / 255
          // Each addition rounds back to a byte. Invert the ramps to skip only
          // tails below half a unit even in the brightest channel, keeping ties.
          const threshold = 0.49 / (brightest * gain)
          if (threshold > 168) continue
          const start = threshold < 53 ? threshold * (0.48 / 53) : 0.48 + (threshold - 53) * (0.21 / 115)
          const end = 1 - threshold * (0.31 / 168)
          let v = Math.ceil(top + height * start - 0.5)
          const stop = Math.ceil(top + height * end - 0.5) * stride + x * 4
          for (let at = v * stride + x * 4; at < stop; at += stride, v++) {
            const u = (v + 0.5 - top) * invHeight
            const alpha = u < 0.48 ? u * (53 / 0.48)
              : u < 0.69 ? 53 + (u - 0.48) * (115 / 0.21) : (1 - u) * (168 / 0.31)
            const k = alpha * gain
            pixels[at] += red * k
            pixels[at + 1] += green * k
            pixels[at + 2] += blue * k
          }
        }
      }
    }
    ctx.putImageData(band,0,row)
    for (let side of [0.054, 0.126, 0.24, 0.78, 0.86, 0.96]) {
      glow(side * w, h * 0.6, 0.058 * w, h * 0.42, side > 0.86 ? '#7869ed' : '#32e9cd', 0.177)
      if (!daylight) reflect(side * w, 0.43 * h, 0.097 * w, h * (0.27 + noise(side) * 0.31), '#4cdcea', 0.17)
    }
  }
  function moon() {
    const x = (w / h < 1.2 ? 0.101 : 0.105) * w,
      y = h * 0.182
    const r = Math.min(0.089 * w, h * 0.111)
    // Keep the disc, bats and path of reflected light on one sky plate.
    // Sample it in camera space in the water pass, behind every opaque
    // object. The surrounding waves retain their world-space coordinates.
    const water = ctx
    const plate = document.createElement('canvas')
    plate.width = Math.ceil(5 * r)
    plate.height = Math.ceil(3.5 * r + 0.84 * h)
    ctx = plate.getContext('2d')
    ctx.translate(2.5 * r - x, 2.5 * r - y)
    glow(x, y, r * 2.5, r * 2.5, '#9affa4', 0.39)
    glow(x, y, r * 1.48, r * 1.48, '#ffd392', 0.5)
    const g = ctx.createLinearGradient(x, y - r, x, y + r)
    g.addColorStop(0, '#ffefb5')
    g.addColorStop(0.6, '#ffce78')
    g.addColorStop(1, '#ee7830')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, y, r, 0, tau)
    ctx.fill()
    ctx.save()
    ctx.clip()
    for (let i = 0; i < 22; i++) {
      ctx.fillStyle = i % 2 ? '#fffeca27' : '#dd70201d'
      ctx.beginPath()
      ctx.arc(
        x + r * (2 * noise(i) - 1),
        y + r * (2 * noise(i + 0.6) - 1),
        r * (0.04 + 0.19 * noise(i - 0.2)),
        0,
        tau,
      )
      ctx.fill()
    }
    ctx.restore()
    reflect(x, y + r, r * 2.4, h * 0.42, '#ffba67', 0.61)
    for (let j = 0; j < 12; j++) {
      const t = j / 12
      const a = x + r * (2.78 * t - 1.2),
        b = y + r * (0.206 + 0.297 * Math.sin(4 * t) - 0.69 * t * t + noise(j) * 0.446)
      ctx.save()
      ctx.translate(a, b)
      ctx.rotate(noise(j + 0.25) * 1.12 - 0.74)
      const k = (0.045 + 0.113 * noise(j + 0.44)) * r
      ctx.scale(k, k)
      ctx.fillStyle = '#091829'
      ctx.beginPath()
      ctx.moveTo(0, 0.36)
      for (const d of [1, -1]) {
        ctx.bezierCurveTo(0.28 * d, 0.03, 0.29 * d, 0.16, 0.38 * d, 0.23)
        ctx.quadraticCurveTo(0.53 * d, -0.11, 0.75 * d, 0.03)
        ctx.quadraticCurveTo(0.7 * d, -0.35, 1.12 * d, -0.67)
        ctx.quadraticCurveTo(0.47 * d, -0.64, 0.16 * d, -0.22)
        ctx.lineTo(0.119 * d, -0.4)
        ctx.lineTo(0, -0.29)
      }
      ctx.fill()
      ctx.restore()
    }
    ctx = water
    const map = new T.CanvasTexture(plate)
    map.colorSpace = T.SRGBColorSpace
    room.townMaterials.push(map)
    lunar = (shader) => {
      shader.uniforms.moonMap = { value: map }
      shader.uniforms.plate = {
        value: [(2.5 * r) / plate.width, 1 - (2.5 * r) / plate.height, r / plate.width, r / plate.height],
      }
      shader.vertexShader =
        'varying vec2 skyUV;uniform vec4 plate;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `#include <project_vertex>
        vec2 viewport=vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.);
        vec2 screen=gl_Position.xy*.5+.5;
        float radius=min(.089*viewport.x,.111);
        vec2 centre=vec2(viewport.x<1.2?.101:.105,.818);
        centre+=vec2(.137*max(0.,viewMatrix[0][2]+.06),-.034*(viewMatrix[1][2]-.56));
        skyUV=plate.xy+(screen-centre)*viewport*plate.zw/radius;`,
        )
      shader.fragmentShader =
        'varying vec2 skyUV;uniform sampler2D moonMap;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `#include <map_fragment>
        vec4 disc=texture2D(moonMap,skyUV);
        vec3 colour=mix(sqrt(diffuseColor.rgb),sqrt(disc.rgb),disc.a);
        diffuseColor.rgb=colour*colour;`,
        )
    }
    for (let j = 0; j < 58; j++) {
      const v = noise(j + 0.93)
      glow(
        noise(j + 2.41) * w,
        (0.263 + v * 0.66) * h,
        55 + noise(j) * 170,
        5 + noise(j + 0.1) * 23,
        '#95ebd5',
        0.061 + 0.151 * noise(j),
      )
    }
  }
  if (!theme.dark) {
    // Light haze over the horizon. Spread it up into the clouds on overcast days.
    const foggy = fest === 'halloween'
    for (let j = 0; j < (foggy ? 95 : 26); j++) {
      const x = (noise(j + 0.84) * 1.42 - 0.21) * w
      const y = (foggy ? 0.026 + 0.7 * noise(j - 0.38) ** 1.7 : 0.09 + 0.15 * noise(j)) * h
      glow(
        x,
        y,
        w * (0.055 + 0.18 * noise(j + 2.81)),
        h * (0.012 + 0.046 * noise(j + 0.11)),
        daylight ? '#f1f8ff' : '#ffe2bf',
        foggy ? 0.17 : 0.105,
      )
    }
    if (!daylight && !foggy) {
      const sun = fest === 'christmas' ? 0.85 : 0.142
      glow(sun * w, h * 0.178, h * 0.264, h * 0.228, '#ffb14c', fest === 'christmas' ? 0.33 : 0.62)
      glow(sun * w, h * 0.178, h * 0.108, h * 0.108, '#ffefac', fest === 'christmas' ? 0.57 : 0.94)
      ctx.fillStyle = '#fff8d6'
      ctx.beginPath()
      ctx.arc(sun * w, h * 0.178, h * 0.039, 0, tau)
      ctx.fill()
      reflect(sun * w, h * 0.259, w * 0.164, h * 0.55, '#ffd79c', 0.92)
    }
  }
  if (fest === 'halloween' && !daylight) moon()
  if (fest === 'christmas') aurora()
  if (fest === 'newyear' && !daylight) {
    for (let i = 0; i < 24; i++) {
      const x = noise(i + 2.9) * w,
        y = (0.018 + 0.238 * noise(i + 1)) * h,
        k = 1 + noise(i) * 4
      glow(x, y, 3 * k, 3 * k, '#ffbd33', 0.54)
      stroke(x, y - k * 1.4, x, y + k * 1.4, 1.1, '#ffdb73', 0.83)
      stroke(x - k, y, x + k, y, 0.9, '#fff9d4', 0.92)
    }
  }
  if (fest === 'cny' && !daylight) {
    glow(w * 0.68, h * 0.21, w * 0.57, h * 0.176, '#f34521', 0.15)
    for (let i = 0; i < 36 * (1 + margin * 2); i++) {
      const x = w * (noise(i + 6) * (1 + 2 * margin) - margin),
        y = h * (0.039 + 0.182 * noise(i + 0.7)),
        k = 1 + noise(i) * 3.6
      if (!theme.dark && Math.hypot(x - w * 0.142, y - h * 0.178) < 0.067 * h) continue
      glow(x, y, k * 5, k * 6, '#ff4425', 0.67)
      ctx.fillStyle = '#ff782d'
      ctx.fillRect(x - k * 0.74, y - k, k * 1.48, k * 1.78)
      ctx.fillStyle = '#fff2a8'
      ctx.fillRect(x - k * 0.52, y + k * 0.38, k * 1.04, k * 0.44)
    }
  }
  for (let i = 0; i < 390 * (1 + 2 * margin) ** 2; i++) {
    const x = w * (noise(i + 9.1) * (1 + 2 * margin) - margin),
      y = h * (noise(i - 8.9) * (1 + 2 * margin) - margin),
      k = noise(i + 8)
    if (y < h * edge) {
      if (!theme.dark) continue
      if (k > 0.92) glow(x, y, 5, 5, ripple, 0.63)
      stroke(x, y, x + 1, y, 0.45 + k, '#ffebcd', k * 0.98)
    } else {
      const r = k * 16 + 3
      stroke(x - r, y, x + r * 0.28, y, 0.55 + 0.85 * k, ripple, 0.035 + 0.112 * noise(i + 1))
    }
  }
  // The waterborne props yield the floor as a group. Their ripples are
  // cached separately so a replay doesn't have to repaint the sky or moon.
  const highlights = document.createElement('canvas')
  const spanX = 1.34,
    spanY = 1.56
  highlights.width = w * density * spanX
  highlights.height = h * density * spanY
  const background = ctx
  ctx = highlights.getContext('2d', { willReadFrequently: true })
  ctx.scale(density, density)
  ctx.translate(0.17 * w, 0.18 * h)
  function finish(water, at, level) {
    ctx = background
    const geo = new T.PlaneGeometry(1, 1)
    // A low orbit can see beyond the painted part of the bay. Extend only
    // the plain horizon colours, without allocating a larger canvas or
    // smearing an edge lantern into a long streak.
    const span = 1 + margin * 2
    ctx.fillStyle = gradient
    const strip = 3 / density
    for (const side of [0, 1]) {
      ctx.fillRect((side * span - margin) * w - side * strip, -margin * h, strip, span * h)
      ctx.fillRect(-margin * w, (side * span - margin) * h - side * strip, span * w, strip)
    }
    for (let i = 0; i < 4; i++) {
      const u = (i % 2) * 7 - 3,
        v = Math.floor(i / 2) * 7 - 3
      geo.attributes.position.setXYZ(i, ...at(u, v, level + 0.013))
      geo.attributes.uv.setXY(i, (u + margin) / span, 1 - (v + margin) / span)
    }
    geo.computeBoundingSphere()
    const map = new T.CanvasTexture(sheet)
    map.colorSpace = T.SRGBColorSpace
    const mat = new T.MeshBasicMaterial({ map, fog: false, toneMapped: false, depthWrite: false })
    if (lunar) mat.onBeforeCompile = lunar
    room.townMaterials.push(mat)
    const back = mesh(room.still, geo, mat, 0, 0, 0)
    back.receiveShadow = back.castShadow = false
    back.renderOrder = 1
    const patch = new T.PlaneGeometry(1, 1)
    for (let i = 0; i < 4; i++) {
      const [x, , z] = at((i % 2) * spanX - 0.17, Math.floor(i / 2) * spanY - 0.18)
      patch.attributes.position.setXYZ(i, x, 0.018, z)
    }
    patch.computeBoundingSphere()
    const texture = new T.CanvasTexture(highlights)
    texture.colorSpace = T.SRGBColorSpace
    const sheen = new T.MeshBasicMaterial({
      map: texture,
      transparent: true,
      fog: false,
      toneMapped: false,
      depthWrite: false,
    })
    room.townMaterials.push(sheen)
    const light = mesh(water, patch, sheen, 0, 0, 0)
    light.receiveShadow = light.castShadow = false
    light.renderOrder = 2
    return back
  }
  return { reflect, glow, stroke, finish }
}
