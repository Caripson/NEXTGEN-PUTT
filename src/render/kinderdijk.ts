import * as T from 'three'
import {WATER} from '../course/geometry'
import {DEG,offset,point,seeded,type Point} from '../course/model'
import {Art,place,tint,v3} from './art'
import {blossoms,clump,house} from './props'
import type {Designer} from './types'

function mill(art:Art,p:Point,yaw:number,size:number){
  const at=(x:number,y:number,z=0)=>offset(p,yaw,-size*z,x*size,y*size)
  const wall='#a76949',oak='#3d3130',cream='#f3dfaf'
  art.put('taper',at(0,.35),size*.55,size*.7,size*.55,wall,yaw*DEG)
  art.put('taper',at(0,.78),size*.43,size*.31,size*.43,'#876047',yaw*DEG)
  art.put('orb',at(0,.97),size*.42,size*.29,size*.43,'#393435',yaw*DEG)
  art.put('rod',at(0,.68),size*.62,size*.047,size*.62,oak)
  art.put('box',at(0,.12,.267),size*.133,size*.22,size*.036,cream,yaw*DEG)
  art.put('box',at(0,.12,.284),size*.099,size*.2,size*.024,'#283f38',yaw*DEG)
  for(let i=0;i<16;i++){
    const q=offset(at(0,.695),i*22.5,.293*size)
    art.beam(q,place(q,0,size*.108),.012*size,cream)
    art.beam(place(q,0,size*.107),offset(at(0,.802),(i+1)*22.5,.293*size),.009*size,cream)
  }
  for(const y of [.36,.55,.872])for(let i=0;i<6;i++){
    const q=offset(at(0,y),i*60+yaw,(.278-.084*y)*size)
    art.put('box',q,size*.09,size*.123,size*.026,cream,(i*60+yaw)*DEG)
    art.put('box',q,size*.064,size*.097,size*.03,oak,(i*60+yaw)*DEG)
  }
  const rotor=new Art()
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2
    const end=(l:number,w=0)=>point((Math.sin(a)*l+Math.cos(a)*w)*size,(Math.cos(a)*l-Math.sin(a)*w)*size)
    rotor.beam(point(),end(.87),size*.027,oak,'box')
    rotor.quad(end(.18),end(.87),end(.87,.094),end(.18,.094),cream)
    rotor.beam(end(.135,.104),end(.87,.104),size*.01,oak)
    for(let j=0;j<14;j++)rotor.beam(end(.14+j*.055,-.02),end(.14+j*.055,.122),size*.009,'#70422b')
  }
  rotor.put('orb',point(),size*.12,size*.12,size*.1,'#ce3826')
  const blade=rotor.build(false)
  blade.position.copy(v3(at(0,.9,.341)))
  blade.rotation.order='YXZ'
  blade.rotation.y=-yaw*DEG
  return blade
}
export const kinderdijk:Designer=(course,detail)=>{
  const group=new T.Group(),field=new Art(),bank=new Art(),reeds=new Art(),rnd=seeded(3235)
  const veg=course.hole.conditions.vegetation
  const {minX,maxX,minZ}=course.bounds
  const low=detail==='low'
  const wings:T.Group[]=[]
  for(const side of [-1,1]){
    const x=side<0?minX-1.44:maxX+1.6
    field.put('box',point(x+side*42,-1.03,-5),84,1.44,160,'#85aa43')
    bank.put('box',point(x,-.78,-3),.33,1.14,66,'#8e4838')
    bank.put('box',point(x,-.2,-3),.44,.083,66,'#dd9a71')
    for(let j=0;j<4;j++)for(let i=0;i<61;i++){
      const q=point(x-.04*side,-.29-.2*j,7-.48*i+(j%2)*.24)
      bank.put('box',q,.29,.184,.464,tint('#ae5841',.58+.74*rnd()))
    }
    for(let i=0;i<6;i++){
      const z=4-i*11.37+(side>0?-9:0)
      const p=point(x+side*(4.4+i*.93),-.3,z)
      wings.push(mill(field,p,side*27,6.17+rnd()*3))
      if(i%2===0)house(field,place(p,side*3.46,0,4.27),2.56,side*22,'#864332')
    }
    for(let i=0;i<(low?35:82)*veg;i++){
      const p=point(x-side*(.25+rnd()*.54),WATER,-18+rnd()*22)
      clump(reeds,p,.69+.92*rnd(),rnd,i%2?'#748b31':'#a39546',9)
      const tip=offset(p,94,.12,0,.81+rnd()*.61)
      reeds.beam(p,tip,.023,'#779342')
      reeds.beam(tip,place(tip,.023,.28),.072,'#7c4226')
    }
    for(let row=0;row<8;row++){
      const q=point(x+side*(1.72+row*1.14),-.27,minZ-7)
      const col=['#f54c39','#ffbd32','#ea4263','#ffd366'][row%4]
      field.put('box',q,.85,.27,44,col)
      if(!low&&veg>0)for(let k=0;k<8;k++)blossoms(field,place(q,0,.065,7+k*1.32),6,.7,rnd,col)
    }
  }
  for(let i=0;i<5;i++){
    const q=point(-42+i*19,-.64,minZ-59)
    field.put('box',q,19,1.25,12,'#719046')
    house(field,place(q,2,.56),4.8,11)
  }
  const grass=reeds.build()
  group.add(field.build(false),grass,bank.build(),...wings)
  return {group,update(t){
    const sec=t.reduced?0:t.seconds
    grass.rotation.z=-Math.sin(sec*1.18)*t.wind.x*.0046
    wings.forEach((g,i)=>g.rotation.z=-sec*(.27+.032*(i%4))+i*.62)
  }}
}

