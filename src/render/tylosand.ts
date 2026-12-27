import * as T from 'three'
import {WATER} from '../course/geometry'
import {offset,point,seeded,type Point} from '../course/model'
import {Art,place,tint} from './art'
import {clump,pine} from './props'
import type {Designer} from './types'

function tower(art:Art,p:Point){
  const at=(x:number,y:number,z:number)=>place(p,x,y,z)
  const white='#f9efd6',red='#dd4837',blue='#316689'
  for(const x of [-1,1])for(const z of [-1,1]){
    art.beam(at(x*1.35,-.3,z*1.35),at(x*.98,2.4,z*.98),.16,white,'box')
    art.beam(at(x*1.25,.25,z*1.25),at(-x*1.04,2,z*1.04),.11,white,'box')
    art.put('box',at(x*1.47,2.83,z*1.45),.086,.86,.086,white)
  }
  art.put('box',at(0,2.28,0),3.25,.2,3.16,red)
  for(const side of [-1,1]){
    art.put('box',at(0,3.23,1.46*side),3.08,.1,.09,white)
    art.put('box',at(1.46*side,3.23,0),.09,.1,3,white)
    for(let i=0;i<8;i++){
      art.put('box',at((i-3.5)*.37,2.82,1.46*side),.042,.84,.042,white)
      art.put('box',at(1.46*side,2.82,(i-3.5)*.37),.042,.84,.042,white)
    }
  }
  art.put('box',at(0,2.98,0),2.16,1.26,2,white)
  art.put('box',at(0,3.92,0),2.12,.73,1.96,blue)
  for(const x of [-1,0,1])for(const s of [-1,1]){
    art.put('box',at(1.04*x,3.91,s),.08,.85,.08,white)
    art.put('box',at(1.04*s,3.91,x),.08,.85,.08,white)
  }
  art.put('box',at(0,4.35,0),2.64,.18,2.46,red,0,0,.055)
  art.put('box',at(0,4.46,0),2.9,.082,2.64,white,0,0,.055)
  art.put('box',at(0,3.05,1.01),.68,.22,.07,red)
  art.put('box',at(0,3.05,1.01),.22,.68,.07,red)
  art.beam(at(-1,4,0),at(-1,6.41,0),.049,white)
  art.quad(at(-1,6.35,0),at(.3,6.17,.12),at(.27,5.64,.12),at(-1,5.8,0),'#ffaa28')
  art.quad(at(-1,6.35,0),at(.3,6.17,.12),at(.3,5.93,.12),at(-1,6.08,0),red)
  for(const sign of [-1,1])art.beam(at(.65+sign*.44,2.35,1.54),at(.65+sign*.44,-.16,3.5),.107,white,'box')
  for(let i=0;i<9;i++)art.put('box',at(.65,2.27-i*.263,1.58+.21*i),.94,.118,.24,'#c79669')
}

export const tylosand:Designer=(course,detail)=>{
  const group=new T.Group(),beach=new Art(),grass=new Art(),rand=seeded(901)
  const {minX,maxX,minZ,maxZ}=course.bounds
  const edge=minZ-4.8
  const high=detail!=='low'
  beach.put('box',point(0,-.967,(edge+105)/2),204,1.14,105-edge,'#ffdea4')
  for(let i=0;i<75;i++){
    const side=i%2===0?-1:1
    const z=edge+rand()*53
    const width=6+rand()*9
    const x=side<0?minX-width*.55-rand()*45:maxX+width*.55+rand()*39
    const h=1+rand()*3.4
    beach.put('orb',point(x,-1.2,z),width,h*1.64,5+rand()*8,tint('#f1d29a',.84+rand()*.36))
    if(i%3===0&&z>edge+8)pine(beach,point(x,.9,z),h*1.3,rand)
  }
  const density=course.hole.conditions.vegetation
  for(let i=0;i<(high?135:68)*density;i++){
    const s=i%2?-1:1,x=s===1?maxX+.5+rand()*3.5:minX-.5-rand()*3
    const p=point(x,-.34,minZ+rand()*(maxZ-minZ+1.6))
    clump(grass,p,.45+rand()*.81,rand,i%2?'#b8ac4e':'#8c9f49',9)
    if(i%4===0){
      const tip=offset(p,84,.31,0,1.04)
      grass.beam(p,tip,.018,'#a69b4d')
      grass.beam(tip,place(tip,.084,.24),.057,'#f8d88d','taper')
    }
  }
  tower(beach,point(maxX+2.86,-.34,minZ-1))
  for(let i=0;i<7;i++){
    const q=point(minX-4.6-i*2.7,-.48,minZ-2.03+.7*Math.sin(i))
    const color=i%2?'#ee6656':'#428cb8'
    beach.put('rod',place(q,0,1.05),.067,2.46,.067,'#ede5cf')
    for(let j=0;j<12;j++)beach.tri(place(q,0,2.58),offset(q,30*j,1.34,0,2),offset(q,30*(j+1),1.34,0,2),j%2?color:'#f9f2d2')
  }
  for(let i=0;i<11;i++){
    const q=point(-23+i*6,WATER,edge-18-rand()*22)
    beach.put('stone',q,2.74,.56,.87,'#a04638')
    beach.beam(q,place(q,0,3.2),.044,'#463542')
    beach.tri(place(q,.06,.36),place(q,.06,3.13),place(q,1.37,.36),'#fff9ef')
    beach.tri(place(q,-.08,.36),place(q,-.08,2.64),place(q,-.99,.36),i%2?'#d3553b':'#4c81b7')
  }
  const surf=new Art()
  for(let i=0;i<85;i++){
    surf.put('leaf',point((rand()-.5)*70,WATER+.055,edge-rand()*2.2),.75+rand()*3,.076,rand()*.78,'#dcf8f6')
  }
  const foam=surf.build(false,false)
  const gulls=Array.from({length:6},(_,i)=>{
    const bird=new Art()
    for(const s of [-1,1]){
      bird.tri(point(),point(s*.26,.12),point(s*.17,.054,.14),'#fff5dc')
      bird.tri(point(s*.16,.081,.14),point(s*.26,.12),point(s*.46,-.01,.058),'#383840')
    }
    const b=bird.build(false)
    b.position.set(-6+i*1.4,4+Math.sin(i)*1.13,edge-3-i*2.4)
    return b
  })
  const grasses=grass.build()
  group.add(beach.build(),grasses,foam,...gulls)
  return {group,update(t){
    const sec=t.reduced?0:t.seconds
    grasses.rotation.z=Math.sin(sec*1.85)*t.wind.speed*.004
    foam.position.z=.42*Math.sin(sec*1.14)
    gulls.forEach((g,i)=>{
      g.position.x=-6+i*1.4+Math.sin(sec*.24+i*.27)*6
      g.rotation.z=Math.sin(sec*1.9+i)*.3
      g.position.y=4+Math.sin(i+sec*.48)*1.13
    })
  }}
}
