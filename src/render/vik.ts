import * as T from 'three'
import {WATER,floorAt} from '../course/geometry'
import {point,offset,seeded,type Point} from '../course/model'
import {Art,place,tint,v3} from './art'
import type {Designer} from './types'

/** Sections of a basalt colonnade, staggered across true hexagonal rows. */
export const vik:Designer=(course,detail)=>{
  const land=new Art(),mist=new Art(),near=new Art(),rnd=seeded(6884)
  const group=new T.Group(),{minX,maxX,minZ,maxZ}=course.bounds
  const ice='#82939e'
  function stacks(p:Point,r:number,h:number,n:number){
    const w=2*r/n
    for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){
      const x=w*.87*(i+(j%2)*.5),z=w*.75*j,d=Math.hypot(x,z)/r
      if(d>1||rnd()<.06)continue
      const height=(.05+(1-d)*.91)*(.46+rnd()*.84)*h
      const q=place(p,x,height*.5-.27,z)
      const yaw=(i%2)*.03
      land.put('hex',q,w,height+.72,w,tint('#343d49',.52+.86*rnd()),yaw)
      land.put('hex',place(q,0,height*.5+.35),w*.979,.076,w*.979,tint(ice,.35+rnd()*.41),yaw)
    }
  }
  const sparse=detail==='low'
  stacks(point(minX-7.82,WATER,-5.7),7.3,10.43,sparse?10:17)
  stacks(point(maxX+6.34,WATER,-9),5.85,7.53,sparse?10:15)
  for(const [x,z,r,h] of [[-13,-15,4.1,13],[-5.7,-23,3.5,17],[2.43,-18,2.64,9],[10,-28,5.6,14],[18,-44,8.35,19]]){
    stacks(point(x,WATER,minZ+z),r,h,sparse?5:9)
    for(let i=0;i<28;i++){
      const p=offset(point(x,WATER+.097,minZ+z),i*13,r+.3+rnd()*.9)
      mist.put('leaf',p,.9+rnd()*.91,.15,.65,'#d5e0dc',i*.223)
    }
  }
  for(let i=0;i<2;i++){
    const z=i===0?maxZ+2:minZ-1.49
    land.put('orb',point(0,-1.87,z),24,2.96,12,'#35343c')
    for(let j=0;j<95;j++){
      const x=rnd()*20-10
      const a=point(x,WATER+.25,z+(i===0?-1:1)*(3.1+rnd()*2.9))
      land.put('stone',a,1.47,.73,.92,tint('#41404a',.28+1.25*rnd()),j)
      if(j%2)mist.put('leaf',place(a,0,-.13,-1),1.45,.15,.8,'#e1e9e9',j)
    }
  }
  // The sheltered chicane passes between the two spurs.
  for(const strip of course.strips){
    if(strip.owner.shelter!==1)continue
    for(let i=0;i<strip.sections.length;i+=2){
      const {right,left,yaw}=strip.sections[i]
      for(const s of [-1,1]){
        const q=offset(s===1?right:left,yaw,0,s*.48)
        if(floorAt(course,q.x,q.z)||Math.abs(q.x)<1.02)continue
        const h=1.39+.74*rnd()+1.03*Math.sin(i*.22)
        near.put('hex',place(q,0,-1+h*.5),.72,h,.72,tint('#3d4452',.59+.87*rnd()),.04*i)
        near.put('hex',place(q,0,h-1),.7,.064,.7,tint(ice,.35+.42*rnd()),.04*i)
      }
    }
  }
  const flags:T.Group[]=[]
  for(let i=0;i<4;i++){
    const q=point(minX-.22,0,-3.2-i*3)
    const flag=new Art()
    near.put('rod',place(q,0,.59),.041,3.91,.041,'#cbc7b5')
    for(let j=0;j<3;j++){
      const h=.29*(1-j/3),r=.453*j
      flag.quad(point(r,h),point(r+.453,h-.097,.072),point(r+.453,-h+.097,.072),point(r,-h),j%2?'#fffbd9':'#ff623f')
    }
    const bar=flag.build()
    bar.position.copy(v3(place(q,0,2.13)))
    flags.push(bar)
  }
  const foam=mist.build(false,false)
  group.add(land.build(false),near.build(),foam,...flags)
  return {group,update(t){
    const sec=t.reduced?0:t.seconds
    flags.forEach((f,i)=>{
      f.rotation.y=Math.atan2(-t.wind.z,t.wind.x)+.115*Math.sin(sec*5+i)
      f.rotation.z=.074*Math.sin(sec*9+i)-.19/(1+t.wind.speed)
    })
    foam.position.z=.42*Math.sin(sec*2.08)
    foam.position.y=.058*Math.sin(sec*3.79)
  }}
}

