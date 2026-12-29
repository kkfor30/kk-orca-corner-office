import * as T from '../../assets/vendor/three.mjs'
import { bake, ball, cylinder, rod } from '../geometry.mjs'

// Add the movable parts LAST to the house bake. They occupy a known suffix
// of each draw range. During a swell hide that suffix once, animate instances
// of the originals, then put the same cached house back. No idle draw calls.
export function rigging(theme,bulb,pendant){
  const leaves=new T.Group(), lamp=new T.Group()
  for(let j=0;j<14;j++){
    const turn=j*2.4,v=j/14,d=(1-v*.75)*.44,h=.45+v*1.05
    const x=Math.sin(turn)*d,z=Math.cos(turn)*d
    rod(leaves,[0,0,0],[x,h,z],.013,'#5b4a36')
    const l=ball(leaves,x*1.15,h,z*1.15,.13,.3,.03,theme.leaf[j%4])
    l.rotation.order='YXZ'
    l.rotation.y=turn
    l.rotation.x=.95-v*.75
  }
  if (pendant) pendant(lamp,0,0,0)
  else {
    const drop=.62
    cylinder(lamp,0,-drop/2,0,.014,drop,'#17181a')
    cylinder(lamp,0,-drop-.05,0,.09,.2,theme.shade,.3,20)
    ball(lamp,0,-drop-.14,0,.12,.08,.12,bulb)
  }

  const stems=[],lights=[],parts=[],ranges=new Map()
  const add=(model,places,amplitude,still)=>{
    for(const part of bake(model).children.filter(o=>o.isMesh)){
      parts.push({part,places,amplitude})
      for(const [x,y,z,k] of places){
        const copy=part.clone()
        copy.position.set(x,y,z)
        copy.scale.setScalar(k)
        still.add(copy)
      }
    }
  }
  return {
    plant(x,y,z,k){stems.push([x,y+.5*k,z,k])},
    light(x,y,z){lights.push([x,y,z,1])},
    build(still){
      add(leaves,stems,.32,still)
      add(lamp,lights,.61,still)
      bake(still,'keep')
      for(const {part,places} of parts){
        const m=still.children.find(o=>o.isMesh && !o.isInstancedMesh &&
          o.material===part.material && o.castShadow===part.castShadow)
        if(m)ranges.set(m,(ranges.get(m)??0)+places.length*part.geometry.attributes.position.count)
      }
    },
    swing(kit,layers){
      const draws=parts.map(({part,places,amplitude})=>{
        const put=kit.batch(places.length,g=>g.add(part.clone()),part.material.isMeshBasicMaterial)
        return amount=>places.forEach(([x,y,z,k],i)=>put(x,y,z,k,0,amount*amplitude*(1-i*.07)))
      })
      for(const [m,n] of ranges)m.geometry.setDrawRange(0,(m.geometry.index ?? m.geometry.attributes.position).count-n)
      layers.spoil(true)
      return {
        draw(amount){for(const draw of draws)draw(amount)},
        close(){
          for(const m of ranges.keys())m.geometry.setDrawRange(0,Infinity)
          layers.spoil(true)
        },
      }
    },
  }
}
