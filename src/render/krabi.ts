import * as T from 'three'
import {WATER} from '../course/geometry'
import {blend,offset,point,seeded} from '../course/model'
import {Art,place,tint} from './art'
import {blossoms,boulder,clump,decor,tidalPalm} from './props'
import type {Designer} from './types'

/** Karst pinnacles, tide notches, sunlit strata and a broken cap of vegetation. */
function karst(art:Art,x:number,z:number,r:number,h:number,rand:()=>number,far:boolean,green:number){
  const n=far?10:21
  const p=point(x,WATER-.4,z)
  const base=(far?'#637586':'#776662')
  const profile=[[0,1.08],[.045,.92],[.135,1],[.28,.94],[.56,.84],[.72,.76],[.91,.54],[.982,.29],[1,.013]]
  const slide=(rand()-.5)*.49
  const lines=Array.from({length:n},(_,i)=>{
    const a=360*i/n
    const irregular=.81+.21*rand()+.085*Math.sin(i/2)
    const cap=(rand()-.6)*.075+.044*Math.sin(i*.62)
    return profile.map(([u,f])=>{
      const q=offset(p,a+(rand()-.5)*3,r*f*(irregular+rand()*.12),0,h*(u+cap*u**2))
      return place(q,r*slide*u,0,Math.sin(u*4)*r*.13)
    })
  })
  for(let i=0;i<n;i++){
    const line=lines[i],next=lines[(i+1)%n]
    const strip=tint(base,.68+.64*rand())
    for(let k=1;k<line.length;k++){
      const a=line[k-1],b=next[k-1],c=next[k],d=line[k]
      const tintRock=tint(k<2?'#393f47':k>5?'#426452':strip,.77+rand()*.46)
      art.quad(a,b,c,d,tintRock,tint(tintRock,1.17))
      const count=green*(k>=6?(far?.36:1.55):k===2?.36:rand()>.65?.36:.06)
      for(let j=0;j<count;j++){
        if(rand()>count-j)continue
        const pos=blend(c,d,rand()),u=r*(.099+rand()*.194)
        const leaves=tint((far?'#395d69':k>5?'#28634a':'#214d40'),.52+rand()*.96)
        art.put('stone',pos,u*1.6,u*(1+.37*rand()),u*1.46,leaves,rand()*6,rand()*.35)
        if(!far&&j===0)art.put('leaf',place(pos,.05*r,.06*r),u,u*.87,u,tint(leaves,1.51),rand()*6)
      }
      if(!far&&k>2&&k<6){
        const rib=blend(c,d,.63)
        const end=place(blend(a,b,.72),0,r*rand()*.31)
        art.tri(d,rib,end,tint(strip,.57),tint(strip,1.56),tint(strip,.8))
      }
    }
    if(!far){
      const rock=offset(p,i*360/n,r*(1.02+.26*rand()),0,.38)
      boulder(art,rock,r*(.24+.32*rand()),rand,'#5c5960')
    }
  }
}

function longtail(detail:boolean){
  const hull=new Art()
  const at=(u:number,y:number,side:number)=>point(u*4.85,y,side)
  const curve=(u:number)=>Math.pow(Math.abs(u)*2,3)*.33
  for(let j=0;j<20;j++){
    const t=j/20-.5,u=(j+1)/20-.5
    const cross=(s:number,side:number,y:number)=>{
      const w=(.065+Math.sin((s+.5)*Math.PI)**.72*.47)*side
      return at(s,y+curve(s),w*(.83+y*.45))
    }
    for(const sig of [-1,1]){
      const colors=['#602e25','#008384','#f59b27','#73372a','#e6803b']
      for(let i=0;i<5;i++){
        const a=i*.102-.069,b=a+.106
        hull.quad(cross(t,sig,a),cross(u,sig,a),cross(u,sig,b),cross(t,sig,b),colors[i])
      }
      hull.beam(cross(t,sig,.45),cross(u,sig,.45),.061,'#4e2e25')
    }
    hull.quad(cross(t,-1,.27),cross(u,-1,.27),cross(u,1,.27),cross(t,1,.27),'#5a332b')
  }
  for(const x of [-.32,-.1,.13]){
    hull.put('box',at(x,.45,0),.24,.05,1,'#cf7440')
  }
  for(const side of [-.45,.45]){
    hull.beam(at(-.29,.34,side),at(-.31,1.22,side),.034,'#38242b')
    hull.beam(at(.07,.34,side),at(.12,1.22,side),.034,'#38242b')
    hull.quad(at(-.36,1.17,side*1.34),at(.17,1.17,side*1.34),at(.17,1.36,0),at(-.36,1.36,0),'#e64923','#ff9d37')
    hull.beam(at(-.36,1.175,side*1.34),at(.17,1.175,side*1.34),.043,'#ffd56e')
  }
  hull.put('box',at(-.43,.68,0),.54,.41,.42,'#293943',0,0,.24)
  hull.beam(at(-.41,.7,0),at(-.98,-.21,0),.072,'#332d34')
  hull.beam(at(.45,.39,0),at(.58,1.4,0),.14,'#5a3020','box')
  hull.beam(at(.5,.8,0),at(.55,1.17,0),.17,'#e81e33','box')
  for(let i=0;i<6;i++)hull.beam(at(.56,1.19,i*.013),at(.48-i*.024,.75+.061*i,.044*i),.063,['#ff3e42','#ffc32c','#12bcaf'][i%3],'box')
  hull.put('taper',at(-.245,.77,0),.35,.61,.32,'#15455f')
  hull.put('orb',at(-.24,1.061,0),.214,.243,.224,'#9b5031')
  hull.put('cone',at(-.238,1.195,0),.49,.192,.49,'#ffb74f')
  if(detail){
    for(let i=0;i<27;i++)for(const side of [-1,1]){
      const u=i/27
      hull.put('leaf',at(-.49-.74*u,.047,side*(.33+.94*u+.04*Math.sin(i))),.6-.3*u,.05,.083,'#bde6cf')
    }
  }
  return hull.build(false)
}
export const krabi:Designer=(course,detail)=>{
  const group=new T.Group()
  const scene=new Art(),beach=new Art(),rnd=seeded(4073)
  const high=detail!=='low',density=course.hole.conditions.vegetation
  const {minX,maxX,minZ,maxZ}=course.bounds
  const north=Math.min(minZ-10,-30)
  const east=Math.max(maxX+16,26)
  const mountains=[
    [-21,-42,6,16],[-13,-47,5.7,12],[-7,-61,4.7,8],
    [30,-37,6.6,13],[36,-37,9,21],[7,-64,3.8,5.1],[20,-59,4.7,4],
    [-26,-15,6,12],[36,-6,7.4,16],[-13,26,6,12],[13,30,7,10],
    [-1,-78,9,8],[-32,-70,13,16],[-42,-45,10,13],
  ]
  for(const [x,z,r,h] of mountains){
    const zz=z< -25?z+north+30:z>20?z+Math.max(0,maxZ-5):z
    const xx=x>20?x+east-26:x< -18?x+Math.min(minX+6,0):x
    karst(scene,xx,zz,r,h,rnd,!high||Math.abs(z)>(detail==='medium'?38:49),density)
  }
  if(high){
    for(let j=0;j<(detail==='high'?12:6);j++){
      const a=j*360/14+10
      const p=offset(point(),a,91+rnd()*17)
      karst(scene,p.x,p.z,9+12*rnd(),(8+15*rnd())*(j===0?.19:1),rnd,true,0)
    }
  }
  // The island follows its round green when the player moves, rotates or
  // resizes it. Environment placement never relies on an original ID.
  const green=course.hole.parts.find(p=>p.kind==='green')
  if(green){
    const scale=Math.min(1.6,(green.width??4)/5.6)
    const onIsland=(x:number,y:number,d:number)=>{
      const q=offset(green,green.yaw,d*scale,x*scale)
      return point(q.x,y,q.z)
    }
    for(const [x,d,r] of [[-1,-.815,4.65],[1.44,.375,3.52],[-3.63,-3.155,1.92]]){
      beach.put('orb',onIsland(x,-1.03,d),2*r*scale,1.46,2*r*scale,'#ffd692')
    }
    for(let i=0;i<78;i++){
      const a=(i/77-.5)*222
      const p=offset(onIsland(-.61,-.58,-1.015),green.yaw+a,(4.65+rnd()*.76)*scale)
      const sz=(.38+rnd()*.88)*scale
      boulder(beach,p,sz,rnd,'#867666')
      if(i%3===0&&density>0)clump(beach,place(p,0,.28),(.53+rnd())*scale,rnd,'#357947')
    }
    if(density>0)for(let j=0;j<6;j++){
      const p=offset(onIsland(-.64,-.21,-.315),green.yaw+j*36-90,4.04*scale)
      blossoms(beach,p,high?18:5,.66*scale,rnd,j%2?'#ff8b38':'#ff5166')
    }
  }
  const palms=course.hole.parts.filter(tidalPalm)
  const scenery=decor(palms,high)
  for(const {x,z} of palms){
    beach.put('orb',point(x,-.97,z),3.26,1.46,3.04,'#e6be83')
    for(let j=0;j<15;j++){
      const q=offset(point(x,-.59,z),j*24,1.19)
      boulder(beach,q,.5+rnd()*.45,rnd)
      if(density>0&&j%2)clump(beach,place(q,0,.28),rnd()*.74+.48,rnd)
    }
  }
  const boat=longtail(high),passing=longtail(false)
  passing.scale.setScalar(.78)
  group.add(scene.build(false),beach.build(),boat,passing,scenery.group)
  return {group,update(t){
    const s=t.reduced?0:t.seconds
    boat.position.set(17-((s*.78+5.25)%38),WATER+.06+.065*Math.sin(s*1.7),Math.min(-20.4,minZ-2.6))
    boat.rotation.set(.052*Math.sin(1.63*s),Math.PI+.04,.031*Math.cos(1.5*s))
    passing.position.set(-16+(s*.79%40),WATER+.02+.045*Math.cos(s*1.9),Math.min(-27.9,minZ-10))
    passing.rotation.z=.026*Math.sin(s*2.7)
    scenery.group.visible=!t.survey
    scenery.update(t)
  }}
}
