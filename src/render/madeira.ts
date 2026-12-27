import * as T from 'three'
import {WATER,trackSection} from '../course/geometry'
import {offset,point,seeded,type Point} from '../course/model'
import {Art,place,tint} from './art'
import {blossoms,boulder,clump,house} from './props'
import type {Designer} from './types'

export const madeira:Designer=(course,detail)=>{
  const group=new T.Group(),terrain=new Art(),garden=new Art(),surf=new Art(),rnd=seeded(6201)
  const {minX,maxX,minZ,maxZ}=course.bounds
  const low=detail==='low',veg=course.hole.conditions.vegetation
  function terrace(base:Point,w:number,n:number){
    for(let i=0;i<n;i++){
      const r=w*(1-.66*i/n)
      const q=place(base,-i*.38,i*1.23)
      terrain.put('hex',q,r,1.55,r*.87,tint('#966448',.79+.41*rnd()),.15)
      terrain.put('hex',place(q,0,.77),r*1.005,.27,r*.87,tint('#7a9e3a',.67+.55*rnd()),.15)
      for(let j=0;j<6*veg;j++){
        const o=offset(place(q,0,1.25),j*27-104,r*.427)
        terrain.put('leaf',o,2.1,1.46,1.66,tint('#407c37',.72+rnd()*.55),j*.83)
      }
    }
    house(terrain,place(base,-(n-1)*.38,n*1.23-.45),Math.min(3.69,w*.29),-15,'#fff2d6')
    terrain.put('box',place(base,-(n-1)*.38,n*1.23+2.35),3.7,.67,5.04,'#c54b2b',-.27)
  }
  for(let i=0;i<8;i++){
    const q=point(minX-14-rnd()*7,-1,18-i*11)
    terrace(q,16+rnd()*10,5+Math.floor(rnd()*12))
  }
  for(let i=0;i<5;i++){
    const q=point(maxX+21+i*10,-1,14+i*6)
    terrace(q,20+i*4,7+i)
  }
  for(let i=0;i<5;i++){
    const q=point(-9-i*2.7,-1.66,minZ-32-i*6)
    terrain.put('stone',q,23+rnd()*18,17+i*3,20,tint('#395766',.87+rnd()*.56),.16*i)
    terrain.put('stone',place(q,0,2.33),19+i,12+i*3,17,'#638744',.16*i)
  }
  // Support the elevated promenade, leaving the water visible along its outer wall.
  for(const {sections,owner} of course.strips){
    if(owner.kind==='bank'){
      const inner=trackSection(owner,.57)
      const q=offset(inner.center,inner.yaw,0,Math.sign(owner.turn??1)*4.27,-1)
      for(let i=0;i<7;i++){
        const h=4.94-.49*i,base=offset(q,51*i,i*.21)
        garden.put('stone',base,2.65,h*2,2.44,tint('#855744',.69+rnd()*.51),i,.12)
        garden.put('leaf',place(base,0,h*.79),2.35,1.88,2.12,tint('#578336',.65+rnd()*.57),i)
        if(veg>0)blossoms(garden,place(base,0,h*.88),low?5:12,.85,rnd,i%2?'#ed3c77':'#f1782f')
      }
    }
    const n=Math.max(2,Math.round((owner.length??2)/.67))
    for(let j=0;j<n;j++){
      const v=sections.length>1?trackSection(owner,j/n):sections[0]
      const w=owner.width??2.3
      const h=v.center.y-WATER
      garden.put('stone',place(v.center,0,-.8*h),w*1.18,h*1.41,2.39,tint('#9b6b50',.73+.61*rnd()),.12*j)
      const edge=offset(v.left,v.yaw,0,-.73,-v.left.y-.49)
      boulder(garden,edge,.96,rnd,'#6d5149')
      if(veg>0&&j%3===0)clump(garden,place(edge,0,.4),.79,rnd,'#3f8f45')
      for(let i=0;i<7;i++){
        const p=offset(edge,v.yaw,rnd(),-.63-rnd()*1.28)
        surf.put('leaf',point(p.x,WATER+.055,p.z),.43+rnd()*1.3,.047,.31+rnd()*.83,'#d7faff',rnd()*3)
      }
    }
  }
  for(let j=0;j<13;j++){
    const q=point(maxX+1+j*2.67,WATER,minZ-12-rnd()*19)
    terrain.put('stone',q,2.2,.69,.78,'#fdf1d5')
    terrain.tri(place(q,0,.39),place(q,0,3.54),place(q,-1.3,.36),j%3?'#fff5d5':'#e55235')
    terrain.tri(place(q,.06,.36),place(q,.06,2.67),place(q,1.05,.37),'#f4b334')
  }
  const foam=surf.build(false,false)
  group.add(terrain.build(false),garden.build(),foam)
  return {group,update(t){
    const s=t.reduced?0:t.seconds
    foam.position.z=.29*Math.sin(s*1.37)
    foam.position.x=.17*Math.cos(s*1.71)
    foam.position.y=.044*Math.sin(s*1.33)
    foam.visible=maxZ-minZ<100
  }}
}

