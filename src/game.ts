import {fetchHole} from './course/catalog'
import {compile,type Course} from './course/geometry'
import {blend,clamp,direction,distance,normalAngle,places,type Hole} from './course/model'
import {Controls} from './input/controls'
import {en} from './lang/en'
import {sv} from './lang/sv'
import {classic} from './render/ball'
import {midPoint,type CameraMode} from './render/camera'
import {World,type Frame} from './render/world'
import {active,commit,createRound,current,seedFor,settle,type Mode,type Player,type Round} from './rules/match'
import {StepClock,startBall,step,type Ball,type Simulation} from './simulation/physics'
import {DT,daylightAt,windAt} from './simulation/world'
import {preferences,savePreferences,type Preferences} from './storage/preferences'

export type Screen='home'|'game'|'pause'|'settings'
const neutral=()=>({mode:'shot' as CameraMode,yaw:0,zoom:1,pitch:0})
export class Game {
  private listeners=new Set<()=>void>()
  private revision=0
  private raf=0
  private last=0
  private refresh=0
  private clock=new StepClock()
  private sim?:Simulation
  private previous?:Ball
  private fraction=0
  private previewTime=0
  private busy=0
  private toastTime=0
  private serial=0
  private setupSequence=0
  private lost=false
  private closed=false
  world?:World
  input?:Controls
  course?:Course
  prefs=preferences()
  screen:Screen='home'
  returnScreen:Screen='home'
  progress=0
  error=''
  loading=true
  round?:Round
  view=neutral()
  aim=0
  dial=.48
  toast=''
  storageError=false
  subscribe=(cb:()=>void)=>{this.listeners.add(cb);return ()=>{this.listeners.delete(cb)}}
  snapshot=()=>this.revision
  changed=()=>{this.revision++;for(const fn of this.listeners)fn()}
  get lang(){return this.prefs.language==='sv'?sv:en}
  get number(){return this.course?places.indexOf(this.course.hole.conditions.place)+1:9}
  get canHit(){
    return !this.loading&&!this.error&&!this.lost&&this.screen==='game'&&this.round?.stage==='ready'&&!current(this.round).cpu&&this.busy<=0&&!this.sim
  }
  get ball(){return this.sim?.ball??(this.round?active(this.round).ball:this.course?startBall(this.course):undefined)}
  get wind(){
    const r=this.round,c=this.course!
    return windAt(c.hole.conditions,r?seedFor(r):7,r?.tick??this.previewTime/DT)
  }
  get remaining(){return this.course&&this.ball?distance(this.course.cup,this.ball):0}
  get power(){return this.prefs.controls==='pull'?this.input?.charge.power??0:this.dial}
  init(canvas:HTMLCanvasElement){
    this.closed=false
    document.documentElement.lang=this.prefs.language
    try{
      this.world=new World(canvas,this.prefs.quality)
      this.world.configure(this.prefs.quality)
    }catch(error){console.error(error);this.error=this.lang.webgl;this.changed();return}
    canvas.addEventListener('webglcontextlost',e=>{
      e.preventDefault();this.lost=true;this.pause();this.error=this.lang.webgl;this.changed()
    })
    canvas.addEventListener('webglcontextrestored',()=>{
      this.lost=false;this.error='';this.changed()
    })
    this.input=new Controls(canvas,{
      canHit:()=>this.canHit,hit:p=>this.putt(p),adjust:(...d)=>this.adjust(...d),
      outside:()=>this.escape(),reset:()=>this.resetView(),cycle:()=>this.cycle(),
      suspend:()=>this.pause(),resize:()=>this.world?.resize(),changed:this.changed,
      speed:()=>this.prefs.sensitivity,mode:()=>this.prefs.controls
    })
    this.raf=requestAnimationFrame(this.frame)
    void this.home()
  }
  dispose(){
    this.closed=true
    cancelAnimationFrame(this.raf);this.input?.dispose();this.world?.dispose()
  }
  option<K extends keyof Preferences>(key:K,value:Preferences[K]){
    this.prefs={...this.prefs,[key]:value}
    if(!savePreferences(this.prefs))this.storageError=true
    if(key==='language')document.documentElement.lang=this.prefs.language
    if(key==='quality')this.world?.configure(this.prefs.quality)
    this.changed()
  }
  settings(){
    this.returnScreen=this.screen
    this.screen='settings'
    this.changed()
  }
  private async setCourse(hole:Hole){
    this.course=compile(hole)
    this.loading=true
    await this.world!.load(this.course,this.number,n=>{this.progress=n;this.changed()})
    this.progress=1
    this.loading=false
    this.changed()
  }
  async home(){
    const sequence=++this.setupSequence
    this.input?.cancel();this.sim=undefined;this.round=undefined
    this.screen='home';this.toast='';this.busy=0
    try {
      if(this.course?.hole.id!=='krabi'){
        this.loading=true;this.changed()
        const hole=await fetchHole('krabi')
        if(sequence!==this.setupSequence)return
        await this.setCourse(hole)
      }
      this.view=neutral()
      this.changed()
    }catch(error){console.error(error);this.error=this.lang.loadError;this.changed()}
  }
  quick(){if(this.course)void this.start('quick',[this.course.hole],[{...classic,name:this.lang.player+' 1'}])}
  async start(mode:Mode,holes:Hole[],players:Player[]){
    this.setupSequence++
    this.input?.cancel();this.sim=undefined;this.previous=undefined
    if(this.course?.hole!==holes[0])await this.setCourse(holes[0])
    this.round=createRound(mode,holes,players,this.course!,Math.floor(Math.random()*4294967296))
    this.screen='game'
    this.clock.reset();this.toast='';this.busy=0
    this.resetView()
    this.changed()
  }
  pause(){
    if(this.screen==='game'){
      this.screen='pause'
      this.input?.cancel()
      this.changed()
    }
  }
  resume(){this.screen='game';this.last=0;this.changed()}
  escape(){
    if(this.screen==='pause')this.resume()
    else if(this.screen==='settings'){this.screen=this.returnScreen;this.changed()}
    else this.pause()
  }
  resetView(){
    if(this.input?.charge.active||!this.course)return
    this.view=neutral()
    const b=this.ball
    this.aim=b&&this.round&&active(this.round).strokes?direction(b,this.course.cup):this.course.tee.yaw
    this.view.yaw=this.aim
    this.changed()
  }
  cycle(){
    if(this.input?.charge.active)return
    const mode=this.view.mode==='shot'?'overview':this.view.mode==='overview'?'top':'shot'
    this.view={...neutral(),mode,yaw:mode==='shot'?this.aim:mode==='overview'?19:0}
    this.changed()
  }
  adjust(dx:number,dy:number,pinch:number,orbit:boolean){
    if(!this.canHit||this.input?.charge.active)return
    if(orbit){
      this.view.yaw=normalAngle(this.view.yaw-dx*.29)
      this.view.pitch=clamp(this.view.pitch+dy*.004,-.45,.64)
      this.view.zoom=clamp(this.view.zoom*pinch,.45,3.8)
    }else{
      this.nudge(dx*.208*this.prefs.sensitivity)
    }
    this.changed()
  }
  nudge(amount:number){
    if(!this.canHit||this.input?.charge.active)return
    this.aim=normalAngle(this.aim+amount)
    if(this.view.mode==='shot')this.view.yaw=this.aim
    this.changed()
  }
  putt(power:number){
    if(!this.canHit||!this.round||!this.course||this.input?.charge.active)return
    const r=this.round
    const s=commit(r,this.course,{power,yaw:this.aim,tick:r.tick})
    if(!s)return
    this.serial=r.serial;this.sim=s
    this.previous=undefined
    if(this.prefs.tips)this.option('tips',false)
    this.toast='';this.changed()
  }
  private endStroke(s:Simulation){
    const r=this.round!
    const index=r.turn
    if(!settle(r,s,this.serial))return
    const t=this.lang
    this.toast=s.outcome==='water'?t.water:s.outcome==='fault'?t.fault:r.seats[index].max?t.limit:s.outcome==='sunk'?r.seats[index].strokes===1?t.ace:t.sunk:''
    this.busy=s.outcome==='sunk'?.69:s.outcome==='water'?.61:.24
    this.toastTime=1.96
    this.changed()
  }
  get transition(){return this.busy>0}
  private advance=()=>{
    if(this.screen!=='game'||!this.round||!this.course)return
    const r=this.round
    if(this.toastTime>0&&(this.toastTime-=DT)<=0){this.toast='';this.changed()}
    if(this.busy>0){
      this.busy-=DT
      if(this.busy<=0){
        this.sim=undefined;this.previous=undefined
        this.resetView()
        this.changed()
      }
      return
    }
    if(r.stage!=='ready'&&r.stage!=='moving')return
    r.seconds+=DT
    if(r.stage==='ready'){r.tick++;return}
    const s=this.sim
    if(!s)return
    this.previous={...s.ball,q:[...s.ball.q]}
    step(this.course,s)
    r.tick=s.tick
    if(s.outcome!=='moving')this.endStroke(s)
  }
  private render(dt:number){
    const c=this.course,r=this.round,b=this.ball
    if(!c||!b||!this.world)return
    const env=c.hole.conditions
    const seconds=r?.seconds??this.previewTime
    const clock=r?.tick??this.previewTime/DT
    const interp=this.previous&&this.sim?.outcome==='moving'?{...b,...blend(this.previous,b,this.fraction)}:b
    let mode:CameraMode=r?this.view.mode:'menu'
    const ballCam=this.sim&&this.sim.outcome==='moving'&&this.remaining<1.38&&this.sim.age>32&&!this.prefs.reduced
    if(ballCam&&mode==='shot')mode='cup'
    const focus=mode==='top'||mode==='overview'?midPoint(c):interp
    const frame:Frame={
      time:{seconds,tick:clock,wind:this.wind,daylight:r?daylightAt(env,seconds):env.daylight,reduced:this.prefs.reduced},
      view:{...this.view,mode,seconds,focus,locked:!!this.input?.charge.active,reduced:this.prefs.reduced},
      style:r?current(r):classic,ball:interp,guide:this.canHit?this.prefs.assist:'off',aim:this.aim,ghosts:[]
    }
    this.world.draw(frame,dt)
  }
  private frame=(now:number)=>{
    if(this.closed)return
    this.raf=requestAnimationFrame(this.frame)
    const dt=this.last?Math.min(.2,(now-this.last)/1000):0
    this.last=now
    if(this.error||this.lost||document.hidden||this.loading)return
    this.input?.tick(dt)
    if(!this.round)this.previewTime+=dt
    if(this.screen==='game')this.fraction=this.clock.advance(dt,this.advance)
    this.render(dt)
    if(this.screen==='game'&&now-this.refresh>80){this.refresh=now;this.changed()}
  }
}
