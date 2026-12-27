/** Build plain JSON originals from the very same parts used by Course Studio. */
import {writeFileSync} from 'node:fs'
import {defaults,envelope,part,point,type Conditions,type Part,type Place,type Kind,type Point} from '../src/course/model'
import {trackSection} from '../src/course/geometry'
import {schema,writeCourse} from '../src/course/format'

let parts: Part[]=[]
function add(kind:Kind,x:number,z:number,yaw=0,props:Partial<Part>={},y=0){
  const piece={...part(kind,'p'+(parts.length+1),x,z,y,yaw),...props}
  parts.push(piece)
  return piece
}
function after(p:Part,kind:Kind,props:Partial<Part>){
  const {center,yaw}=trackSection(p,1)
  return add(kind,center.x,center.z,yaw,props,center.y)
}
function rail(a:Point,b:Point,props:Partial<Part>={}){
  return add('rail',(a.x+b.x)/2,(a.z+b.z)/2,Math.atan2(b.x-a.x,a.z-b.z)*180/Math.PI,{length:Math.hypot(a.x-b.x,a.z-b.z),...props},(a.y+b.y)/2)
}
function save(place:Place,name:string,par:number,changes:Partial<Conditions>={}){
  const hole={id:place,revision:1,name,par,conditions:{...defaults(place),...changes},parts}
  writeFileSync('public/holes/'+place+'.ngputt.json',writeCourse(envelope([hole]))+'\n')
  parts=[]
}
function krabi(){
  add('tee',0,0)
  add('straight',0,2,0,{width:2.44,length:4.28,surface:'wood',walls:7})
  add('straight',0,-2.28,0,{width:4.2,length:2.22,walls:3})
  for(const s of [-1,1])rail(point(s*1.22,0,-2.28),point(s*2.1,0,-2.28),{trim:'wood',height:.18})
  add('ramp',0,-4.5,0,{width:1.75,length:1.6,rise:0.51,walls:1})
  rail(point(-2.1,0,-4.5),point(-0.875,0,-4.5))
  const turn=add('curve',1.45,-4.5,0,{width:1.3,length:2*Math.PI/3,turn:60})
  const pier=after(turn,'bridge',{width:1.65,length:3,surface:'felt'})
  const arc=after(pier,'curve',{width:1.85,length:3.3*Math.PI*5/6,turn:-150})
  const {center}=trackSection(arc,1)
  after(arc,'straight',{width:1.85,length:center.x-2.8})
  const back=center.z-0.925
  add('landing',0,-9.13,0,{width:5.6,length:-back-9.13,walls:1})
  rail(point(2.8,0,-9.13),point(2.8,0,center.z+0.925),{trim:'wood',height:0.18})
  add('green',0,back,0,{width:5.6,turn:180})
  add('cup',0,-13.76)
  for(const [x,z,height] of [[-1.42,-2.26,0.52],[1.42,-2.26,0.52],[-2.98,-9.35,0.75],[2.98,-9.35,0.75],[5.16,-6.14,0.7],[6.79,-10.7,0.82],[-2.94,-14.76,0.82]]){
    add('decor',x,z,0,{decor:'lantern',height})
  }
  add('decor',-3.85,-11.9,27,{decor:'palm',height:5.8},-0.52)
  add('decor',3.65,-16,-75,{decor:'palm',height:4.5},-0.49)
  save('krabi','Last Light',4,{wind:1.7,bearing:77,gust:0.32,turf:'#329963'})
}
function tylosand(){
  add('tee',0,0)
  const start=add('straight',0,1.22,0,{width:3.1,length:3.87,walls:7})
  const crest=after(start,'hill',{width:3.1,length:4.7,height:.28})
  after(crest,'straight',{width:3.1,length:2.9,walls:3})
  add('green',0,-10.65,0,{width:4.04,turn:254})
  add('cup',0,-10.89)
  add('sand',-1.18,-8.22,0,{length:1.52,width:.73})
  add('sand',1.17,-2.14,0,{length:.94,width:.72})
  for(const s of [-1,1]){
    add('decor',s*1.94,-4.7,0,{decor:'reeds',height:1.08},-.28)
    add('decor',s*1.94,-5.7,0,{decor:'reeds',height:1.32},-.28)
    add('decor',s*2.39,-11.3,0,{decor:'flowers',height:.94},-.18)
  }
  save('tylosand','West Coast Welcome',2,{wind:1.18,bearing:106,gust:.17,turf:'#42a962',border:'stone',daylight:.74})
}
krabi()
tylosand()
writeFileSync('docs/ngputt.schema.json',JSON.stringify({$schema:'https://json-schema.org/draft/2020-12/schema',title:'NEXTGEN PUTT 1',...schema},null,2)+'\n')
