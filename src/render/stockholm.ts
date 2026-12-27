import * as T from 'three'
import {WATER} from '../course/geometry'
import {offset,point,seeded,type Point} from '../course/model'
import {Art,place,tint} from './art'
import {boulder,house,pine,clump} from './props'
import type {Designer} from './types'

/** Painted passenger steamer, local +X points to the bow. */
function steamer(){
  const hull=new Art(), ivory='#fff4d8', navy='#203149'
  hull.put('box',point(0,.14),6.5,.7,1.65,navy)
  hull.put('box',point(0,.44),6.5,.11,1.7,'#eb773d')
  for(const s of [-1,1]){
    hull.tri(point(3.21,.47,.86*s),point(4.36,.62),point(3.14,-.38,.8*s),navy)
    hull.tri(point(4.36,.62),point(3.88,-.3),point(3.14,-.38,.8*s),navy)
    hull.tri(point(3.21,.48,.86*s),point(4.37,.63),point(3.21,.48),ivory)
    for(let i=0;i<11;i++){
      const x=-2.84+.55*i
      hull.put('box',point(x,.94,.716*s),.399,.48,.039,'#214956')
      hull.beam(point(x,1.54,s*.82),point(x,1.88,s*.82),.038,ivory)
      hull.put('rod',point(x,.31,.842*s),.132,.038,.132,ivory,0,Math.PI/2)
    }
    hull.beam(point(-2.87,1.88,s*.82),point(2.84,1.88,s*.82),.044,ivory)
  }
  hull.put('box',point(0,.95),6.23,.89,1.43,ivory)
  hull.put('box',point(.08,1.46),6.49,.14,1.78,ivory)
  hull.put('box',point(1.76,1.81),1.44,.63,1.4,ivory)
  hull.put('box',point(1.76,1.93),1.49,.31,1.44,'#1f424d')
  hull.put('box',point(1.77,2.18),1.75,.15,1.56,ivory)
  hull.put('rod',point(-.43,2.05),.59,1.24,.59,'#efb236')
  hull.put('rod',point(-.43,2.64),.618,.26,.618,navy)
  hull.beam(point(.7,1.39),point(.7,3.83),.065,ivory)
  hull.beam(point(-2.98,.4),point(-3.23,2.52),.06,navy)
  hull.quad(point(-3.23,2.46),point(-4.05,2.3,.09),point(-4.12,1.83,.08),point(-3.17,1.96),'#187bae')
  hull.beam(point(-3.29,2.21,.018),point(-4.06,2.05,.112),.084,'#ffd956','box')
  hull.beam(point(-3.52,2.36,.05),point(-3.54,1.92,.05),.084,'#ffde5c','box')
  const rng=seeded(71)
  for(const s of [-1,1])for(let i=0;i<74;i++){
    const u=i/74
    hull.put('leaf',point(3-14*u,.072+rng()*.053,s*(.74+2.35*u+rng()*.36)),.6+rng()*.85,.071,.15+rng()*.18,tint('#dbf9f8',.8+.28*rng()),-s*.15)
  }
  return hull.build(false)
}
export const stockholm:Designer=(course,detail)=>{
  const group=new T.Group(),land=new Art(),near=new Art(),rnd=seeded(891)
  const {minX,maxX,minZ,maxZ}=course.bounds
  const veg=course.hole.conditions.vegetation
  function skerry(p:Point,r:number,settled=false){
    land.put('stone',place(p,0,-.17),r*2,r*.46,r*1.67,tint('#806f69',.87+rnd()*.23))
    land.put('orb',place(p,0,.03),r*1.93,r*.34,r*1.71,'#a09a90')
    for(let i=0;i<(detail==='low'?5:10)*veg;i++){
      const a=i*137.5
      const q=offset(p,a,r*(.3+rnd()*.35),0,r*.12)
      pine(land,q,1.65+rnd()*3.24,rnd)
    }
    for(let i=0;i<9;i++){
      const q=offset(p,i*40,r*.85)
      boulder(land,q,.45+rnd()*1.34,rnd,'#7c7976')
    }
    if(settled){
      const o=place(p,r*.14,r*.1,r*.61)
      house(land,o,2.84,9)
      land.put('box',place(o,0,-.11,1.43),4.47,.22,4.72,'#78513c')
      for(let j=0;j<4;j++)land.put('rod',place(o,-2.14+j*1.4,-.54,3.72),.16,1.7,.16,'#654633')
    }
  }
  for(let i=0;i<16;i++){
    const a=22.5*i
    skerry(offset(point((minX+maxX)/2,WATER,(minZ+maxZ)/2),a,48+17*rnd()),9+8*rnd(),i%4===0)
  }
  skerry(point(minX-5,WATER,minZ-6.3),5.41,true)
  skerry(point(maxX+5.25,WATER,minZ-5),4.53,true)
  skerry(point(1.4,WATER,minZ-22.71),6.2,true)
  skerry(point(maxX+6.9,WATER,maxZ+3),5.8)
  const stage=course.hole.parts.find(p=>p.decor==='redHouse')
  if(stage){
    near.put('box',place(stage,0,-.21),2.91,.24,3.3,'#b67b50')
    for(const s of [-1,1])for(const q of [-1,1])near.put('rod',place(stage,s*1.34,-.53,q*1.46),.18,1.39,.18,'#693e2f')
  }
  for(let i=0;i<19;i++){
    const x=minX-1.6-rnd()*1.44
    const p=point(x,WATER,minZ+1.6+rnd()*6.6)
    boulder(near,p,.7+rnd()*1.67,rnd,'#907d72')
    if(i<11*veg)clump(near,place(p,0,.28),.53+rnd()*.52,rnd,'#7b9b42')
  }
  for(const q of [point(minX-.61,0,minZ-.46),point(maxX+.52,0,minZ-.52)]){
    near.put('taper',place(q,0,-.08),.18,2.33,.18,'#624138')
    for(let i=0;i<3;i++)near.put('rod',place(q,0,.61+.15*i),.185,.08,.185,'#ffeed1')
    near.put('cone',place(q,0,1.21),.28,.32,.28,'#d6382c')
  }
  const boat=steamer()
  group.add(land.build(false),near.build(),boat)
  return {group,update(t){
    const sec=t.reduced?0:t.seconds
    boat.position.set((sec*1.13+26)%65-32,WATER+.055*Math.sin(sec*1.26),minZ-13.84)
    boat.rotation.set(.052*Math.cos(sec*1.86),.083,.022*Math.cos(sec*.97))
  }}
}

