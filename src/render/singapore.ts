import * as T from 'three'
import {WATER} from '../course/geometry'
import {point,seeded,type Point} from '../course/model'
import {Art,glow,place,radialTexture,tint} from './art'
import {clump} from './props'
import type {Designer} from './types'

/** Painted ribbons of office lights are instanced along each facade. */
export const singapore:Designer=(course,detail)=>{
  const group=new T.Group(),city=new Art(),lights=new Art(),roof=new Art(),rnd=seeded(70023)
  const {minX,maxX,minZ,maxZ}=course.bounds
  const veg=course.hole.conditions.vegetation
  const high=detail!=='low'
  function tower(p:Point,h:number,w:number,d:number,close=false){
    const dark=tint(['#1a2954','#343668','#332b52','#1a4460'][Math.floor(rnd()*4)],.57+rnd()*.79)
    const neon=['#fc7ca7','#52ecf2','#75c5fa','#ffc564'][Math.floor(rnd()*4)]
    city.put('box',place(p,0,h*.5),w,h,d,dark)
    const top=place(p,0,h-.3)
    const spacing=close?.43:high?.77:1.04
    for(const s of [-1,1]){
      const across=4
      for(let j=1;j<h/spacing-.5;j++){
        const color=rnd()>.55?'#fcd39c':'#79e5fc'
        for(let i=0;i<across;i++){
          const u=(i+.5)/across-.5
          if(rnd()>.5)lights.put('box',place(p,w*u,j*spacing,s*d*.5),w*.194,spacing*.36,.035,tint(color,.26+rnd()*.74))
          if(rnd()>.55)lights.put('box',place(p,s*w*.5,j*spacing,d*u),.031,spacing*.36,d*.193,tint(color,.19+rnd()*.81))
        }
      }
      city.put('box',place(p,s*(w*.5-.09),h*.5),.18,h,d+.18,'#415373')
      if(rnd()>.53)lights.put('box',place(p,s*w*.5,h*.5,d*.5),.086,h,.17,neon)
    }
    lights.put('box',top,w+.1,.071,d+.1,neon)
    if(!close){
      city.put('box',place(top,0,.68),w*.66,1.18,d*.7,dark)
      if(rnd()<.48){
        city.put('rod',place(top,0,1.46),.067,2.77,.067,'#33344d')
        lights.put('orb',place(top,0,2.88),.17,.17,.17,'#ff424e')
      }
    }
  }
  for(const s of [-1,1]){
    for(let i=0;i<12;i++){
      const x=s>0?maxX+11.43+rnd()*14:minX-11.12-rnd()*12
      tower(point(x,WATER,maxZ+18-i*5.87),6+rnd()*17,3.54+rnd()*3,3.38+rnd()*2)
    }
    for(let i=0;i<12;i++){
      const z=s===1?maxZ+24+rnd()*12:minZ-27-rnd()*17
      tower(point(5.69*i-34,WATER,z),6+rnd()*20,4.35+rnd()*2,4.7)
    }
  }
  const bay=point(3.49,WATER,minZ-21)
  for(const s of [-1,0,1]){
    const p=place(bay,s*5.1)
    tower(p,11.67,3.84,4.71)
    city.put('box',place(p,0,5.82,-2.14),4.09,12.4,.62,'#9b95ad',0,.12)
  }
  city.put('orb',place(bay,.86,12.49),21.43,2.26,6.34,'#6d6c95')
  lights.put('orb',place(bay,.86,12.94),20.31,1.32,6.17,'#ffc079')
  city.put('box',place(bay,.46,13.43),14.79,.58,4.45,'#224856')
  const near=course.strips.filter(s=>s.owner.kind==='straight'&&!s.owner.rise&&s.owner.y>1)
  for(const {owner:p} of near){
    if(p.yaw!==0)continue
    const base=place(p,0,-p.y+WATER,-p.length!/2)
    tower(base,p.y-WATER-.16,Math.max(.5,p.width!-.18),Math.max(.5,p.length!-.19),true)
    for(const s of [-1,1]){
      const q=place(p,p.width!*.5*s,0,-p.length!*.5)
      lights.put('box',place(q,0,.14),.12,.032,p.length!,'#65f6f7')
      roof.put('box',place(q,s*.31,-.23),.57,.49,p.length!,'#313b60')
      for(let j=0;j<12*veg;j++)clump(roof,place(q,s*.35,-.06,p.length!*(rnd()-.5)),.44+rnd()*.24,rnd,'#3b9767',8)
    }
  }
  const map=radialTexture([[0,'#ffffff'],[.065,'#fff6b8bf'],[.34,'#ffc47f3a'],[1,'#ff964600']])
  for(let i=0;i<20;i++){
    const p=point(-32+i*3.58,1.05,minZ-9.78)
    lights.put('orb',p,.17,.138,.17,'#ffdc7f')
    group.add(glow(map,p,'#ff826e',2.45))
  }
  city.put('box',point(0,.63,minZ-10),74,.61,1.42,'#454857')
  for(let i=0;i<9;i++)city.put('box',point(i*8-32,-.24,minZ-10),.5,2,.8,'#393548')
  const cars=new Art()
  for(let i=0;i<15;i++){
    const p=point(rnd()*41-21,1.18,minZ-9.64)
    cars.put('box',p,.64,.154,.31,'#deeaff')
    cars.put('box',place(p,-.64),.33,.092,.29,'#fa2944')
  }
  const traffic=cars.build(false,false),bright=lights.build(false,false)
  group.add(city.build(false),bright,traffic,roof.build())
  return {group,update(t){
    const sec=t.reduced?0:t.seconds
    traffic.position.x=sec*3.71%46-22
    bright.traverse(o=>{if(o instanceof T.InstancedMesh)o.material.color.setScalar((1.17-.52*t.daylight)*course.hole.conditions.lights)})
  }}
}

