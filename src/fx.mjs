import * as T from '../assets/vendor/three.mjs'

// The record player is a room hotspot. Its notes exist only while it plays.
function notesFor(scene) {
  const notes = ['♪', '♫'].map((s) => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d')
    g.font = '700 104px "Helvetica Neue", Arial, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.lineWidth = 12
    g.strokeStyle = '#2a211a'
    g.strokeText(s, 64, 68)
    g.fillStyle = '#ffd27a'
    g.fillText(s, 64, 68)
    const map = new T.CanvasTexture(c)
    map.colorSpace = T.SRGBColorSpace
    return new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })
  })
  const sheet = new T.PlaneGeometry(0.62, 0.62)
  const tune = Array.from({ length: 9 }, (_, i) => {
    const m = new T.Mesh(sheet, notes[i % 2])
    m.visible = false
    scene.add(m)
    return m
  })
  return {
    draw(t,source,camera){
      for (const [i, m] of tune.entries()) {
        m.visible = true
        const k = (t * 0.22 + i / tune.length) % 1
        m.position.set(
          source.x + Math.sin(t * 0.9 + i * 2) * (0.4 + k * 1.5),
          source.y + 0.3 + k * 4,
          source.z + 1 + k * 1.6,
        )
        m.scale.setScalar(Math.sin(Math.PI * k) * 1.25 + 0.001)
        m.quaternion.copy(camera.quaternion)
      }
    },
    dispose(){
      for(const m of tune)m.removeFromParent()
      for(const note of notes){note.map.dispose();note.dispose()}
      sheet.dispose()
    },
  }
}

export function effects(scene){
  let playing
  function close(){
    playing?.dispose()
    playing=null
  }
  return {
    tick(t,acts,source,camera){
      if(!(acts.vinyl>t)){
        if(playing)close()
        return
      }
      playing??=notesFor(scene)
      playing.draw(t,source,camera)
    },
    close,
  }
}
