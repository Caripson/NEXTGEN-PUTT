import * as T from 'three'
import {DECK,cellAt,contains,planeY,nearestOnWall,type Course} from '../course/geometry'
import {DEG,clamp,direction,distance,offset,point,type Point} from '../course/model'
import {v3} from './art'

export type CameraMode='menu'|'preview'|'shot'|'overview'|'top'|'cup'|'edit'|'inspect'
export interface CameraState {
  mode:CameraMode
  yaw:number
  zoom:number
  pitch:number
  focus:Point
  locked:boolean
  reduced:boolean
  seconds:number
  offsetX?:number
  offsetY?:number
  range?:number
  fly?:number
}
export function midPoint(c:Course){
  const bb=c.bounds
  return point((bb.maxX+bb.minX)/2,(bb.minY+bb.maxY)/2,(bb.maxZ+bb.minZ)/2)
}
export function frameDistance(c:Course,aspect:number){
  const b=c.bounds
  return Math.max(4.5,(b.maxZ-b.minZ)*1.24,(b.maxX-b.minX)/Math.max(.25,aspect)*1.25)
}
// Fit the real course vertices inside the region left free by the HUD.
// Perspective foreshortening matters near the player, especially in portrait.
export function fitCourse(c:Course,origin:Point,yaw:number,angle:number,fov:number,aspect:number,safeX:number,safeY:number){
  const u=Math.sin(yaw*DEG),v=Math.cos(yaw*DEG),sin=Math.sin(angle),cos=Math.cos(angle)
  const half=Math.tan(fov*DEG/2)
  let d=3
  const visit=(p:Point)=>{
    const x=p.x-origin.x,y=p.y-origin.y,z=p.z-origin.z
    const f=u*x-v*z
    const depth=cos*f-sin*y
    d=Math.max(d,Math.abs(v*x+u*z)/(half*aspect*safeX)-depth,Math.abs(sin*f+cos*y)/(half*safeY)-depth)
  }
  for(const f of c.faces){visit(f.a);visit(f.b);visit(f.c)}
  visit(point(c.cup.x,c.cup.y+1.97,c.cup.z))
  return d
}
/** Raise and shorten the boom when the sightline crosses a railing or tunnel wall. */
function boom(c:Course,focus:Point,yaw:number,back:number,height:number){
  let h=height,limit=Infinity
  for(let i=1;i<=16;i++){
    const t=i/16
    const p=offset(focus,yaw,-back*t)
    const cell=cellAt(c,p.x,p.z)
    if(!cell)continue
    for(const f of cell.faces){
      if(!contains(f,p.x,p.z))continue
      const ceiling=planeY(f,p.x,p.z)-DECK-.09
      if(ceiling>focus.y+.08)limit=Math.min(limit,(ceiling-focus.y)/t)
    }
    for(const w of cell.walls){
      const q=nearestOnWall(w,p.x,p.z)
      if(distance(p,q)>w.radius+back/26||q.y>focus.y+.56||q.y+w.height<focus.y-.12)continue
      const required=(q.y+w.height+.09-focus.y)/t
      if(required>back*2.7&&w.height>.42)return offset(focus,yaw,-Math.max(.18,back*(t-.1)),0,.28)
      h=Math.max(h,Math.min(back*2.2,required))
    }
  }
  if(limit<h&&back>.51)return boom(c,focus,yaw,back*.72,Math.min(h*.72,limit))
  return offset(focus,yaw,-back,0,Math.min(h,limit))
}
export class Rig {
  camera=new T.PerspectiveCamera(52,1,.022,265)
  private desired=new T.PerspectiveCamera()
  private shifted=new T.Vector2()
  private previous:CameraMode|null=null
  private snap=true
  private glide=0
  private arrival=0
  private focus=new T.Vector3()
  constructor(){this.camera.layers.enable(1)}
  reset(){this.snap=true}
  update(c:Course,frame:CameraState,dt:number,w:number,h:number){
    const cam=this.camera,mode=frame.mode
    if(frame.locked&&!this.snap)return this.focus
    const vertical=h>w,aspect=w/h
    let yaw=frame.yaw,fov=vertical?61:52
    let start:Point,look:Point
    let shiftX=0,shiftY=0
    const ball=frame.focus
    const zoom=frame.zoom
    const t=frame.reduced?0:frame.seconds
    if(this.previous==='menu'&&mode==='shot')this.glide=.78
    this.glide=Math.max(0,this.glide-dt)
    switch(mode){
      case 'menu':{
        yaw=c.tee.yaw+(vertical?5.5:12.5)+Math.sin(t*.16)*1.65
        const short=h<510&&!vertical
        fov=vertical?55:short?51:45
        const d=vertical?1.17:short?1.31:1.41
        start=offset(ball,yaw,-d,0,(vertical?.485:.607)+.006*Math.sin(t*.42))
        const angle=vertical?.341:short?.177:.187
        look=offset(start,yaw,4,0,-4*Math.tan(angle))
        shiftX=vertical?0:-.134
        shiftY=vertical?.006:0
        break
      }
      case 'preview':{
        const mid=midPoint(c)
        yaw=-20+Math.sin(t*.13)*13
        const a=.87
        const width=vertical?1:1-Math.min(440/w,.44)-.03
        const height=vertical?Math.max(.21,.49-141/h):Math.max(.45,1-(h<510?152:183)/h)
        const d=fitCourse(c,mid,yaw,a,fov,aspect,width*.87,height*.86)
        start=offset(mid,yaw,-d*Math.cos(a),0,d*Math.sin(a))
        look=mid;shiftX=(1-width)*.5;shiftY=(1-height)*.5
        break
      }
      case 'shot':{
        const d=clamp(2.03/zoom,.54,4.7)
        start=boom(c,ball,yaw,d,d*(.63+frame.pitch))
        look=offset(ball,yaw,d*.87,0,-.015)
        shiftY=frame.offsetY??0
        if(frame.fly){
          const a=clamp(frame.fly*1.14,0,1)
          const u=a*a*(3-2*a)
          const mid=midPoint(c)
          const heading=-18+frame.fly*36
          const length=fitCourse(c,mid,heading,.94,fov,aspect,.75,.66)
          const high=offset(mid,heading,-length*Math.cos(.94),0,length*Math.sin(.94))
          start=v3(start).lerp(v3(high),u)
          look=v3(look).lerp(v3(mid),u)
        }
        break
      }
      case 'overview':{
        const mid=frame.focus
        const a=clamp(.87+frame.pitch,.19,1.52)
        const dist=clamp(fitCourse(c,mid,yaw,a,fov,aspect,.78,.72)/zoom,2,219)
        start=offset(mid,yaw,-dist*Math.cos(a),0,dist*Math.sin(a))
        look=mid
        break
      }
      case 'top':case 'edit':case 'inspect':{
        const a=mode==='inspect'?clamp(.84+frame.pitch,.23,1.54):Math.PI/2-.00001
        const d=clamp(frame.range??(fitCourse(c,ball,yaw,a,fov,aspect,.76,.72)/zoom),1.5,219)
        shiftX=frame.offsetX??0;shiftY=frame.offsetY??0
        start=offset(ball,yaw,-d*Math.cos(a),0,d*Math.sin(a))
        look=ball
        break
      }
      case 'cup':{
        const d=clamp(distance(ball,c.cup),.1,25)
        // Look back over the lip along the incoming line. Keep the two rays centred.
        if(d>1.34)this.arrival=direction(ball,c.cup)
        if(this.previous!=='cup'&&d<=1.34)this.arrival=yaw
        const cameraYaw=this.arrival
        start=offset(c.cup,cameraYaw,1.23+d*.091,.79+d*.083,.58+d*.089)
        const eye=v3(start)
        const bisector=v3(ball).sub(eye).normalize().add(v3(c.cup).sub(eye).normalize())
        look=eye.add(bisector)
        fov=vertical?68:55
        shiftY=frame.offsetY??0
        break
      }
    }
    const raw=mode==='edit'||mode==='inspect'
    const k=frame.reduced||this.snap||raw||(mode==='cup'&&this.previous!=='cup')?1:1-Math.exp(-dt*(this.glide>0?5.8:mode==='shot'?11:8))
    this.desired.position.copy(v3(start))
    this.desired.lookAt(v3(look))
    cam.position.lerp(this.desired.position,k)
    cam.quaternion.slerp(this.desired.quaternion,k)
    cam.fov+=(fov-cam.fov)*k
    cam.aspect=aspect
    this.shifted.lerp(new T.Vector2(shiftX,shiftY),k)
    cam.setViewOffset(w,h,this.shifted.x*w,this.shifted.y*h,w,h)
    cam.updateMatrixWorld()
    this.previous=mode;this.snap=false
    this.focus.copy(v3(look))
    return this.focus
  }
  ground(x:number,y:number,width:number,height:number,level:number){
    const p=new T.Vector3(2*x/width-1,1-2*y/height,.5).unproject(this.camera)
    const ray=new T.Ray(this.camera.position,p.sub(this.camera.position).normalize())
    return ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-level),new T.Vector3())
  }
}
