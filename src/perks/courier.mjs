import * as T from '../../assets/vendor/three.mjs'
import { ball, box, cylinder, rod, ring } from '../geometry.mjs'

const ink='#172d47', gold='#ffac20', snow='#fffdf3', red='#ed4038', teal='#009b99'

// Body faces local +Z. Each wing folds on its shoulder instead of scaling the bird.
export function couriers(batch,n) {
  const pivot=new T.Group()
  const body=batch(n,g=>{
    ball(g,0,0,0,.42,.41,.75,snow)
    ball(g,0,.29,.48,.43,.45,.43,snow)
    ball(g,0,.23,.91,.23,.11,.25,gold)
    ball(g,0,.18,1.05,.17,.08,.12,'#e77c1c')
    for(const d of [-1,1]){
      ball(g,d*.254,.38,.81,.073,.097,.075,ink)
      ball(g,d*.256,.417,.87,.023,.03,.024,snow)
      ball(g,d*.31,.23,.75,.078,.045,.055,'#ff9380')
      ball(g,d*.12,.1,-.7,.13,.08,.43,ink).rotation.y=-d*.22
      rod(g,[d*.13,-.24,.1],[d*.15,-.55,.15],.046,gold)
      ball(g,d*.15,-.54,.19,.1,.058,.13,gold)
    }
    cylinder(g,0,.66,.48,.29,.155,teal,.33)
    box(g,0,.614,.76,.54,.08,.4,ink,.035)
    cylinder(g,0,.78,.48,.07,.09,gold)
    ball(g,0,.036,.44,.435,.115,.39,red)
    box(g,.34,.07,-.12,.16,.07,.77,red).rotation.y=-.27
  })
  const wings=[-1,1].map(d=>batch(n,g=>{
    ball(g,d*.45,.08,0,.71,.14,.4,snow).rotation.z=d*.18
    for(let j=0;j<4;j++){
      const x=1.16-j*.097,z=.135-j*.167
      ball(g,d*x,.125,z,.55,.085,.131,j<2?ink:'#57718d').rotation.y=d*.27
      ball(g,d*(x-.23),.147,z+.04,.45,.089,.132,j<2?snow:'#e0eff8').rotation.y=d*.27
    }
  }))
  const bag=batch(n,g=>{
    box(g,0,0,0,.75,.77,.54,'#f9b451',.045)
    box(g,0,.31,0,.82,.16,.593,'#ffe49c',.025)
    box(g,0,-.31,0,.76,.13,.56,'#d36b32',.02)
    ring(g,0,.38,0,.19,.044,ink)
    for(const d of [-1,1]){
      ball(g,0,.008,d*.273,.192,.193,.026,red)
      ball(g,.009,.017,d*.299,.106,.054,.014,snow)
      box(g,-.09,0,d*.302,.065,.093,.015,snow,.006)
    }
  })
  const chute=batch(n,g=>{
    for(let j=0;j<8;j++){
      const t=j*Math.PI/4,x=.66*Math.cos(t),z=.66*Math.sin(t)
      const lobe=ball(g,x*.65,1.55,z*.65,.43,.32,.31,j%2?red:snow)
      lobe.rotation.y=-t
      if(j%2===0)rod(g,[x,1.53,z],[0,.37,0],.021,ink)
    }
    ball(g,0,1.68,0,.55,.29,.55,red)
    ball(g,0,1.97,0,.097,.083,.097,gold)
  })
  return {
    bird(x,y,z,k,yaw,bank,beat,fold){
      pivot.position.set(x,y,z)
      pivot.rotation.set(.02,yaw,bank,'YXZ')
      pivot.scale.setScalar(k)
      pivot.updateMatrix()
      body(0,0,0,1,0,0,0,1,1,pivot.matrix)
      for(const d of [-1,1]){
        const flap=(.21+.54*Math.sin(beat))*(1-fold)-.24*fold
        wings[(d+1)/2](.28*d,.044,-.03,1,d*fold*1.32,d*flap,0,1,1,pivot.matrix)
      }
    },
    bag,chute,
  }
}

export function snacks(batch,n) {
  return [
    batch(n,g=>{
      cylinder(g,0,0,0,.23,.61,snow,.176)
      cylinder(g,0,.007,0,.237,.27,teal,.212)
      cylinder(g,0,.326,0,.244,.096,ink,.265)
      cylinder(g,0,.38,0,.207,.05,ink)
    }),
    batch(n,g=>{
      box(g,0,-.048,0,.72,.49,.41,snow,.18)
      ball(g,0,.123,0,.258,.244,.201,snow)
      box(g,0,-.16,0,.275,.316,.453,'#203736',.022)
      ball(g,.113,.152,.177,.09,.085,.044,red)
    }),
    batch(n,g=>{
      ball(g,-.07,0,0,.346,.256,.17,'#ffa334')
      for(const d of [-1,1]){
        ball(g,.29,.078*d,0,.179,.08,.09,gold).rotation.z=d*.63
        ball(g,-.24,.057,d*.14,.046,.052,.03,ink)
        for(let j=0;j<3;j++)box(g,-.077+j*.085,0,d*.16,.031,.17,.032,'#cd5e20').rotation.z=-.4
      }
    }),
    batch(n,g=>{
      box(g,0,-.26,0,.095,.42,.09,'#ebbf80')
      box(g,0,.133,0,.43,.614,.25,'#fa416e',.114)
      for(const d of [-1,1])box(g,-.073,.153,d*.12,.06,.33,.045,'#ffafb2')
    }),
  ]
}
