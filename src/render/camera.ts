import * as T from 'three'
import {cellAt,nearestOnWall,type Course} from '../course/geometry'
import {clamp,distance,offset,point,type Point} from '../course/model'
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
}
export function midPoint(c:Course){
  const bb=c.bounds
  return point((bb.maxX+bb.minX)/2,(bb.minY+bb.maxY)/2,(bb.maxZ+bb.minZ)/2)
}
export function frameDistance(c:Course,aspect:number){
  const b=c.bounds
  return Math.max(4.5,(b.maxZ-b.minZ)*1.24,(b.maxX-b.minX)/Math.max(.25,aspect)*1.25)
}
/** Raise and shorten the boom when the sightline crosses a railing or tunnel wall. */
function boom(c:Course,focus:Point,yaw:number,back:number,height:number){
  let h=height
  for(let i=1;i<=16;i++){
    const t=i/16
    const p=offset(focus,yaw,-back*t)
    const cell=cellAt(c,p.x,p.z)
    if(!cell)continue
    for(const w of cell.walls){
      const q=nearestOnWall(w,p.x,p.z)
      if(distance(p,q)>w.radius+back/26||q.y>focus.y+.56||q.y+w.height<focus.y-.12)continue
      const required=(q.y+w.height+.09-focus.y)/t
      if(required>back*2.7&&w.height>.42)return offset(focus,yaw,-Math.max(.18,back*(t-.1)),0,.28)
      h=Math.max(h,Math.min(back*2.2,required))
    }
  }
  return offset(focus,yaw,-back,0,h)
}
export class Rig {
  camera=new T.PerspectiveCamera(52,1,.022,265)
  private desired=new T.PerspectiveCamera()
  private shifted=new T.Vector2()
  private previous:CameraMode|null=null
  private snap=true
  private glide=0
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
        const d=frameDistance(c,vertical?aspect:aspect*.59)*(vertical?2.16:1.26)
        yaw=-24+Math.sin(t*.13)*17
        start=offset(mid,yaw,-d*.61,0,d*.63)
        look=mid;shiftX=vertical?0:.187;shiftY=vertical?.313:.099
        break
      }
      case 'shot':{
        const d=clamp(2.03/zoom,.54,4.7)
        start=boom(c,ball,yaw,d,d*(.63+frame.pitch))
        look=offset(ball,yaw,d*.87,0,-.015)
        break
      }
      case 'overview':{
        const mid=frame.focus
        const dist=clamp(frameDistance(c,aspect)*.88/zoom,2,130)
        const a=clamp(.87+frame.pitch,.19,1.52)
        start=offset(mid,yaw,-dist*Math.cos(a),0,dist*Math.sin(a))
        look=mid
        break
      }
      case 'top':case 'edit':case 'inspect':{
        const d=clamp(frame.range??(frameDistance(c,aspect)*(mode==='top'?1:1.04)/zoom),1.5,160)
        shiftX=frame.offsetX??0;shiftY=frame.offsetY??0
        const a=mode==='inspect'?clamp(.84+frame.pitch,.23,1.54):Math.PI/2-.00001
        start=offset(ball,yaw,-d*Math.cos(a),0,d*Math.sin(a))
        look=ball
        break
      }
      case 'cup':{
        const d=clamp(distance(ball,c.cup),.1,8)
        start=offset(c.cup,yaw,-1.2-d*.24,1.14,.54+d*.32)
        look=point((ball.x+c.cup.x)*.5,c.cup.y+.068,(ball.z+c.cup.z)*.5)
        fov=vertical?63:55
        break
      }
    }
    const raw=mode==='edit'||mode==='inspect'
    const k=frame.reduced||this.snap||raw?1:1-Math.exp(-dt*(this.glide>0?5.8:mode==='shot'?11:8))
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
