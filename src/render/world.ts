import * as T from 'three'
import {type Course} from '../course/geometry'
import {distance,type Point} from '../course/model'
import {guideline,type Assist} from '../input/guide'
import type {Ball} from '../simulation/physics'
import {disposeTree,markLayer,v3} from './art'
import {Atmosphere} from './atmosphere'
import {golfer,type Ghost,type Style} from './ball'
import {Rig,type CameraState} from './camera'
import {track} from './track'
import {WORLD_LAYER,type Detail,type Landscape,type Quality,type SceneTime} from './types'

const environments={
  tylosand:async()=>(await import('./tylosand')).tylosand,
  stockholm:async()=>(await import('./stockholm')).stockholm,
  vik:async()=>(await import('./vik')).vik,
  kinderdijk:async()=>(await import('./kinderdijk')).kinderdijk,
  madeira:async()=>(await import('./madeira')).madeira,
  wadi:async()=>(await import('./wadi')).wadi,
  kyoto:async()=>(await import('./kyoto')).kyoto,
  singapore:async()=>(await import('./singapore')).singapore,
  krabi:async()=>(await import('./krabi')).krabi,
}

export interface Frame {
  time:Omit<SceneTime,'detail'>
  view:CameraState
  ball:Ball
  style:Style
  ghosts:Ghost[]
  guide:Assist
  aim:number
  hidden?:boolean
  hidePole?:boolean
}
export class World {
  readonly renderer:T.WebGLRenderer
  readonly scene=new T.Scene()
  readonly rig=new Rig()
  private air?:Atmosphere
  private env?:Landscape
  private field?:ReturnType<typeof track>
  private player=golfer()
  private course?:Course
  private guides=new T.InstancedMesh(new T.SphereGeometry(1,8,6),new T.MeshBasicMaterial({transparent:true,opacity:.94}),72)
  private guideKey=''
  private serial=0
  private w=1
  private h=1
  private quality:Quality='auto'
  private detail:Detail='medium'
  private dpr=1
  private smoothTime=16.7
  private samples=0
  private widthChanged=true
  private trail?:T.Line
  constructor(readonly canvas:HTMLCanvasElement,quality:Quality){
    this.renderer=new T.WebGLRenderer({canvas,antialias:quality==='high'||(quality==='auto'&&navigator.hardwareConcurrency>=6&&devicePixelRatio<1.6),alpha:false,powerPreference:'high-performance',stencil:false})
    this.renderer.setClearColor(0x0b2538)
    this.renderer.shadowMap.type=T.PCFSoftShadowMap
    this.guides.frustumCulled=false
    this.scene.add(this.player.group,this.guides)
    this.resize()
  }
  get camera(){return this.rig.camera}
  get stats(){return {detail:this.detail,scale:this.dpr,ms:this.smoothTime,...this.renderer.info.render}}
  resize(){
    const w=this.canvas.clientWidth||window.innerWidth,h=this.canvas.clientHeight||window.innerHeight
    if(this.w!==w||this.h!==h||this.widthChanged){
      this.w=w;this.h=h;this.widthChanged=false
      const scale=Math.min(this.dpr,Math.sqrt(4_300_000/w/h))
      this.renderer.setPixelRatio(scale)
      this.renderer.setSize(w,h,false)
      this.rig.reset()
    }
  }
  configure(choice:Quality){
    this.quality=choice
    this.detail=choice==='auto'?(navigator.hardwareConcurrency<=4||Math.min(innerWidth,innerHeight)<720?'medium':'high'):choice
    const ratio=window.devicePixelRatio||1
    this.dpr=this.detail==='high'?Math.min(1.8,ratio):this.detail==='medium'?Math.min(1.25,ratio):Math.min(1,ratio)*.83
    this.renderer.shadowMap.enabled=this.detail!=='low'
    this.samples=0;this.widthChanged=true
    this.resize()
  }
  async load(course:Course,number:number,report:(n:number)=>void=()=>{}){
    const serial=++this.serial
    report(.12)
    const design=await environments[course.hole.conditions.place]()
    if(serial!==this.serial)return
    report(.38)
    const field=track(course,this.detail,number)
    const env=design(course,this.detail)
    markLayer(env.group,WORLD_LAYER)
    report(.68)
    this.clearStage()
    this.course=course
    this.env=env;this.field=field;this.air=new Atmosphere(course)
    this.scene.fog=this.air.fog
    this.scene.add(this.air.group,this.env.group,this.field.group)
    this.rig.reset()
    this.guideKey=''
    report(.88)
  }
  rebuild(c:Course,number:number){
    this.course=c
    const next=track(c,this.detail,number)
    if(this.field)disposeTree(this.field.group)
    this.field=next
    this.scene.add(next.group)
    this.guideKey=''
  }
  setTrace(points:Point[]){
    if(this.trail){disposeTree(this.trail);this.trail=undefined}
    if(!points.length)return
    const geo=new T.BufferGeometry().setFromPoints(points.map(v3))
    this.trail=new T.Line(geo,new T.LineBasicMaterial({color:'#ffdc6b',depthTest:false,transparent:true,opacity:.95}))
    this.trail.renderOrder=10
    this.scene.add(this.trail)
  }
  private drawGuide(c:Course,f:Frame){
    const g=this.guides
    g.visible=f.guide!=='off'&&!f.hidden
    if(!g.visible)return
    const b=f.ball
    const key=[b.x,b.y,b.z,f.guide,f.aim].join('/')
    if(key===this.guideKey)return
    this.guideKey=key
    const {marks,bounce}=guideline(c,b,f.aim,f.guide)
    const matrix=new T.Matrix4(),color=new T.Color()
    g.count=marks.length
    marks.forEach((p,i)=>{
      const r=i===bounce?.047:i%3===0?.025:.016
      matrix.makeScale(r,r*.58,r);matrix.setPosition(p.x,p.y,p.z)
      g.setMatrixAt(i,matrix);g.setColorAt(i,color.set(bounce>=0&&i>=bounce?'#ffd36c':'#fffbe5'))
    })
    g.instanceMatrix.needsUpdate=true
    if(g.instanceColor)g.instanceColor.needsUpdate=true
  }
  private adapt(dt:number){
    if(dt<=0)return
    this.smoothTime+=.06*(1000*dt-this.smoothTime)
    if(this.quality!=='auto'||++this.samples<48)return
    this.samples=0
    const slow=this.smoothTime>29
    if(slow&&this.dpr>.78){
      this.dpr=Math.max(.76,this.dpr-.22);this.widthChanged=true
    }else if(slow&&this.detail!=='low'){
      this.detail=this.detail==='high'?'medium':'low'
      this.renderer.shadowMap.enabled=this.detail!=='low'
    }else if(this.smoothTime<17.5&&this.dpr<Math.min(window.devicePixelRatio,1.38)){
      this.dpr+=.12;this.widthChanged=true
    }
  }
  draw(frame:Frame,delta:number){
    if(!this.course||!this.air||!this.env||!this.field)return
    this.adapt(delta);this.resize()
    const c=this.course
    const t={...frame.time,detail:this.detail}
    const focus=this.rig.update(c,frame.view,delta,this.w,this.h)
    this.air.update(t,this.camera,focus)
    this.env.update(t)
    this.field.update(t,frame.hidePole??(frame.view.mode!=='menu'&&distance(frame.ball,c.cup)<1.9))
    this.player.update(c,frame.ball,frame.style,frame.ghosts,!!frame.hidden)
    const locator=this.player.locator
    locator.visible=!frame.hidden&&['top','overview'].includes(frame.view.mode)
    if(locator.visible){
      locator.position.copy(this.player.ball.position)
      const pixelSize=2*locator.position.distanceTo(this.camera.position)*Math.tan(this.camera.fov*Math.PI/360)/this.h
      locator.scale.setScalar(Math.max(.26,pixelSize*29))
    }
    this.drawGuide(c,frame)
    const plan=frame.view.mode==='edit'
    this.env.group.visible=!plan
    this.air.backdrop(!plan)
    if(!plan)this.air.reflect(this.renderer,this.scene,this.camera,this.detail)
    this.renderer.render(this.scene,this.camera)
  }
  private clearStage(){
    this.air?.dispose()
    if(this.field)disposeTree(this.field.group)
    if(this.env)disposeTree(this.env.group)
    this.setTrace([])
  }
  dispose(){
    this.serial++
    this.clearStage()
    disposeTree(this.scene)
    this.renderer.dispose()
  }
}
