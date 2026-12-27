import * as T from 'three'
import { DEG, blend, clamp, offset, point,seeded,type Part,type Point } from '../course/model'
import { Art, glow, place, radialTexture, tint, v3, type Paint } from './art'
import type { SceneTime } from './types'

type Random=()=>number
export function clump(art:Art,p:Point,height:number,rnd:Random,color:Paint='#508d51',n=12){
  for(let i=0;i<n;i++){
    const a=360*rnd(),r=height*rnd()*.55
    const base=offset(p,a,r)
    const tip=offset(base,a,height*(.14+.27*rnd()),0,height*(.34+.66*rnd()))
    const edge=offset(blend(base,tip,.5),a,-.06*height,.07*height)
    art.tri(base,edge,tip,tint(color,.44),tint(color,.87),tint(color,1.42))
    art.tri(base,edge,offset(base,a,0,.1*height),tint(color,.52))
  }
}
export function blossoms(art:Art,base:Point,n:number,spread:number,rnd:Random,color:Paint){
  for(let i=0;i<n;i++){
    const p=offset(base,rnd()*360,rnd()*spread,0,rnd()*.17)
    art.put('leaf',p,.36,.25,.3,tint('#317749',.65+rnd()*.62),rnd()*3)
    const head=place(p,rnd()*.17-.08,.13,rnd()*.17-.08)
    for(let k=0;k<4;k++){
      art.put('leaf',offset(head,k*90,.034),.062,.056,.076,tint(color,.65+rnd()*.66),k*1.57)
    }
    art.put('leaf',place(head,0,.026),.043,.044,.043,'#ffb537')
  }
}
function palm(wood:Art,p:Point,height:number,yaw:number,rnd:Random,detail:boolean) {
  const h=height
  const centre=(u:number)=>offset(p,yaw,h*(.35*u-.18*u*u),h*.042*Math.sin(u*4),u*h)
  const rings=detail?22:12
  for(let i=0;i<rings;i++){
    const t=i/rings
    const a=centre(t),b=centre((i+1.07)/rings)
    wood.beam(a,b,h*(.058-.028*t),tint(i%3?'#996545':'#81543e',.78+.38*rnd()),'taper')
    if(detail)wood.beam(a,blend(a,b,.12),h*(.059-.027*t),'#513635')
  }
  const leaves=new Art()
  for(let i=0;i<7;i++){
    wood.put('orb',offset(centre(1),i*57,h*.037,0,-h*(.01+.034*rnd())),h*.042,h*.057,h*.049,i%2?'#9a6830':'#b5913b')
  }
  const count=detail?17:11
  for(let k=0;k<count;k++){
    const a=k*137.507+rnd()*18
    const len=h*(.29+rnd()*.21)
    const lift=k%4===0?.97:k%3===0?.82:.55
    const sag=(.67+.34*rnd())*len
    const spine=(t:number)=>offset(point(),a,t*len,Math.sin(t*5)*len*.025,lift*len*t-sag*t*t)
    const color=tint(['#2b7037','#216044','#669431','#398248','#87a52e'][k%5],.72+.54*rnd())
    const segments=detail?21:10
    for(let i=0;i<segments;i++){
      const t=i/segments,u=(i+1)/segments
      const b=spine(t),c=spine(u)
      if(i%3===0)leaves.beam(b,spine(Math.min(1,t+3/segments)),len*(.014-.008*t),'#9b9e3f')
      for(const sign of [-1,1]){
        const end=(v:number,shorten:number)=>{
          const w=(.14+.03*rnd())*Math.sin(v*Math.PI)**.72*len*shorten
          return offset(spine(v),a,.87*w,sign*w,-w*(.44+rnd()*.56))
        }
        const outer=end(t,.98),tip=end(u,rnd()>.23?1:.64)
        const base=tint(color,.68+t*.61)
        leaves.tri(b,c,outer,base,base,tint(base,1.45))
        leaves.tri(c,tip,outer,base,tint(base,1.58),tint(base,1.37))
      }
    }
  }
  const fronds=leaves.build()
  fronds.position.copy(v3(centre(1)))
  return fronds
}

export function house(art:Art,p:Point,size:number,yaw=0,color:Paint='#ae3e31'){
  const at=(x:number,y:number,z:number)=>offset(p,yaw,z*size,x*size,y*size)
  const box=(x:number,y:number,z:number,w:number,h:number,l:number,c:Paint,rz=0)=>art.put('box',at(x,y,z),w*size,h*size,l*size,c,yaw*DEG,0,rz)
  box(0,.35,0,1,.7,1.42,color)
  for(const s of [-1,1]){
    box(s*.27,.84,0,.67,.085,1.59,'#3c3540',-s*.59)
    for(const z of [-.7,.7])box(.48*s,.35,z,.063,.76,.072,'#fff2d6')
    const gable=s*.71
    art.tri(at(-.5,.7,gable),at(.5,.7,gable),at(0,1.04,gable),color)
    box(0,.29,gable,.54,.58,.04,'#fff3db')
    box(0,.265,gable*1.015,.47,.52,.047,'#58352f')
    box(0,.265,s*.753,.015,.52,.012,'#945041')
    for(const k of [-1,1]){
      art.beam(at(k*.21,.48,s*.756),at(k*.024,.07,s*.756),.02*size,'#a96248')
      box(.052*k,.242,s*.771,.019,.063,.029,'#e1a34b')
    }
    for(let j=-5;j<=5;j++){
      box(.502*s,.35,j*.121,.018,.7,.013,tint(color,.73))
    }
    for(let j=0;j<3;j++){
      const z=-.456+j*.45
      box(.514*s,.42,z,.023,.276,.24,'#fff6da')
      box(.531*s,.42,z,.02,.216,.184,'#274457')
      box(.542*s,.464,z,.007,.128,.182,'#4e7581')
      box(.548*s,.42,z,.012,.224,.014,'#ffe9c9')
      box(.548*s,.438,z,.012,.015,.187,'#ffe9c9')
      box(.544*s,.289,z,.067,.022,.271,'#fff6da')
    }
  }
  box(.23,1,.26,.12,.43,.13,'#883f34')
}
export function pine(art:Art,p:Point,h:number,rnd:Random){
  art.put('taper',place(p,0,h*.36),.08*h,h*.72,.08*h,'#573e31')
  for(let i=0;i<4;i++){
    const w=(.55-.085*i)*h
    art.put('cone',place(p,0,(.42+i*.14)*h),w,h*.42,w,tint('#25644e',.66+i*.16+rnd()*.18),rnd()*3)
  }
}
export function bamboo(art:Art,p:Point,h:number,rnd:Random){
  const yaw=rnd()*360
  const end=offset(p,yaw,(rnd()-.5)*.24*h,0,h)
  const green=tint('#669044',.48+rnd()*.8)
  art.beam(p,end,.027*h,green,'taper')
  for(let i=1;i<12;i++){
    const q=blend(p,end,i/12)
    art.beam(q,blend(p,end,i/12+.006),.03*h,tint(green,.62))
    if(i>5&&rnd()<.7){
      for(let j=0;j<6;j++){
        const a=yaw+i*95+j*13
        const tip=offset(q,a,h*(.1+.08*rnd()),0,h*(.12-.19*rnd()))
        art.tri(q,offset(blend(q,tip,.52),a,0,h*.017,h*.023),tip,tint('#529343',.52+.67*rnd()))
      }
    }
  }
}
export function boulder(art:Art,p:Point,size:number,rnd:Random,color:Paint='#9c8573') {
  art.put('stone',p,size*(.85+rnd()*.45),size*(.6+rnd()*.76),size*.86,tint(color,.7+rnd()*.53),rnd()*3,rnd()*.6,rnd()*.3)
}
/** These palms sit on small tidal rocks below the main deck. */
export const tidalPalm=(p:Part)=>p.kind==='decor'&&p.decor==='palm'&&p.y<-.65
export function decor(parts:Part[],detail:boolean){
  const group=new T.Group(),solid=new Art(),emissive=new Art()
  const rnd=seeded(717)
  const glowMap=radialTexture([[0,'#ffffee'],[.12,'#ffc075bc'],[.39,'#ffa74840'],[1,'#ff771000']])
  const lights:T.Sprite[]=[]
  const fronds:T.Group[]=[]
  for(const p of parts){
    const h=p.height??2,a=p.yaw*DEG
    switch(p.decor){
      case 'palm':fronds.push(palm(solid,p,h,p.yaw,rnd,detail&&fronds.length<12));break
      case 'pine':pine(solid,p,h,rnd);break
      case 'rock':boulder(solid,p,h,rnd);break
      case 'bamboo':for(let i=0;i<5;i++)bamboo(solid,offset(p,i*72,h*.08),h*(.76+rnd()*.37),rnd);break
      case 'reeds':clump(solid,p,h,rnd);break
      case 'flowers':{
        solid.put('box',place(p,0,-h*.103),h*.88,h*.23,h*1.02,'#a74e2d',a)
        solid.put('box',place(p,0,-h*.011),h*.94,h*.065,h*1.09,'#e2904c',a)
        solid.put('box',place(p,0,h*.024),h*.8,h*.021,h*.96,'#58332d',a)
        blossoms(solid,place(p,0,h*.055),17,h*.414,rnd,'#ff4f63')
        break
      }
      case 'redHouse':house(solid,p,h,p.yaw);break
      case 'lantern':{
        const at=(k:number)=>place(p,0,k*h)
        const wood='#563936'
        solid.put('rod',at(.25),h*.23,h*.91,h*.23,wood,a)
        solid.put('box',at(.5),h*.47,h*.1,h*.47,'#382836',a)
        emissive.put('box',at(.735),h*.36,h*.39,h*.36,'#ffcc6a',a)
        for(let i=0;i<4;i++){
          solid.put('box',offset(at(.73),p.yaw+i*90+45,h*.254),h*.037,h*.42,h*.037,wood,a)
        }
        solid.put('box',at(.94),h*.52,h*.08,h*.52,wood,a)
        solid.put('cone',at(1.05),h*.69,h*.17,h*.69,'#663b38',a)
        solid.put('orb',at(1.168),h*.094,h*.1,h*.094,'#efaa62')
        const light=glow(glowMap,at(.735),'#ffbd66',h*2.35)
        light.material.depthTest=true
        light.material.opacity=.4
        light.material.sizeAttenuation=true
        lights.push(light)
        break
      }
      case 'buoy':
        solid.put('cone',place(p,0,h*.4),h*.55,h*.94,h*.55,'#ee513e',a)
        solid.put('rod',place(p,0,h*.18),h*.66,h*.16,h*.66,'#fff1c4',a)
        break
      case 'tower':
        solid.put('taper',place(p,0,h*.43),h*.36,h*.88,h*.36,'#ffe7c0',a)
        solid.put('round',place(p,0,h*.77),h*.33,h*.14,h*.33,'#c54631',a)
        solid.put('round',place(p,0,h*.9),h*.39,h*.07,h*.39,'#4e4350',a)
        emissive.put('rod',place(p,0,h*.98),h*.19,h*.13,h*.19,'#ffdd83',a)
        solid.put('cone',place(p,0,h*1.09),h*.34,h*.14,h*.34,'#c04d32',a);break
      case 'windmill':{
        solid.put('taper',place(p,0,h*.44),h*.57,h*.9,h*.57,'#ad7959')
        solid.put('cone',place(p,0,h*.98),h*.48,h*.21,h*.48,'#493338')
        const hub=offset(p,p.yaw,-h*.31,0,h*.8)
        for(let k=0;k<4;k++){
          const q=k*Math.PI/2+.63
          solid.beam(hub,offset(hub,p.yaw,0,Math.sin(q)*h*.72,Math.cos(q)*h*.72),h*.076,'#f1dfba','box',h*.035)
        }break
      }
      case 'boat':
        solid.put('stone',place(p,0,h*.15),h*.65,h*.35,h*1.86,'#ab5933',a)
        solid.put('box',place(p,0,h*.36),h*.64,h*.13,h*1.63,'#e1c49b',a)
        solid.put('rod',place(p,0,h*.81),h*.038,h,h*.038,'#422a25')
        solid.tri(place(p,0,h*.5),place(p,0,h*1.32),offset(p,p.yaw,-h*.64,0,h*.5),'#ff7662')
    }
  }
  const lit=emissive.build(false,false)
  group.add(solid.build(),lit,...fronds,...lights)
  if(!lights.length)glowMap.dispose()
  return {group,update(t:SceneTime,brightness=1){
    const amount=clamp((.69-t.daylight)*1.58*brightness,0,1)
    lights.forEach((s,i)=>s.material.opacity=amount*(.91+.06*Math.sin(t.seconds*3+i)))
    lit.traverse(o=>{if(o instanceof T.InstancedMesh)o.material.color.setScalar(.38+amount*1.48)})
    fronds.forEach((o,i)=>{
      const f=t.reduced?0:(.85+.65*Math.sin(i+1.87*t.seconds)+.34*Math.sin(3*t.seconds-i))*.018
      o.rotation.set(f*t.wind.z,.03*Math.sin(f*20),-f*t.wind.x)
    })
  }}
}
