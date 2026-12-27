import {DEG,clamp,seeded,type Conditions,type Place,type Surface} from '../course/model'
import {speedOf,type Ball,type PhysicsEvent} from '../simulation/physics'
import type {Preferences} from '../storage/preferences'
import type {Wind} from '../render/types'

type Climate={seconds:number;wind:Wind}
type Channel={source:AudioBufferSourceNode;filter:BiquadFilterNode;level:GainNode;pan:StereoPannerNode}
const roll:Record<Surface,[number,number]>={felt:[276,.10],wood:[427,.085],stone:[643,.070],sand:[1461,.058],rough:[524,.131]}
// Band centre, base level and swell period. Examples are entirely synthesized locally.
const landscape:Record<Place,[number,number,number]>={
  tylosand:[1030,.104,6.7],stockholm:[657,.064,4.7],vik:[1024,.112,3.8],
  kinderdijk:[486,.056,6],madeira:[819,.087,8.2],wadi:[338,.052,5.1],
  kyoto:[2169,.049,4.3],singapore:[187,.096,9.3],krabi:[899,.074,5.67]
}
function fade(param:AudioParam,target:number,t:number,duration=.06){
  param.setTargetAtTime(target,t,duration)
}
/** An audio graph is only created inside the first user gesture. No media URLs or samples. */
export class Soundscape{
  private ac?:AudioContext
  private noise?:AudioBuffer
  private effects?:GainNode
  private ambient?:GainNode
  private roll?:Channel
  private wind?:Channel
  private bed?:Channel
  private stop=new AbortController()
  private place?:Place
  private next=0
  private last=-1
  private random=seeded(18147)
  private unlock=()=>{
    try{
      if(!this.ac){
        if(!window.AudioContext)return
        const ac=this.ac=new AudioContext({latencyHint:'interactive'})
        const limiter=ac.createDynamicsCompressor()
        limiter.threshold.value=-13;limiter.ratio.value=4
        limiter.connect(ac.destination)
        this.effects=ac.createGain()
        this.ambient=ac.createGain()
        this.effects.gain.value=this.ambient.gain.value=0
        this.effects.connect(limiter);this.ambient.connect(limiter)
        const clip=this.noise=ac.createBuffer(1,Math.floor(ac.sampleRate*3.79),ac.sampleRate)
        const samples=clip.getChannelData(0)
        const rnd=seeded(756521)
        for(let i=0;i<samples.length;i++)samples[i]=rnd()*2-1
        this.wind=this.channel(this.ambient,'bandpass',.78)
        this.roll=this.channel(this.effects,'bandpass',1.25)
        this.bed=this.channel(this.ambient,'lowpass',.54)
      }
      if(this.ac.state!=='running')void this.ac.resume().catch(()=>{})
    }catch{this.dispose()}
  }
  listen(){
    const signal=this.stop.signal
    for(const action of ['pointerdown','keydown','touchend','click'])window.addEventListener(action,this.unlock,{signal,capture:true,passive:true})
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)this.suspend()
      else if(this.ac)void this.ac.resume().catch(()=>{})
    },{signal})
    window.addEventListener('pagehide',()=>this.suspend(),{signal})
  }
  private suspend(){
    if(this.ac)void this.ac.suspend().catch(()=>{})
  }
  private channel(bus:AudioNode,type:BiquadFilterType,q:number):Channel{
    const ac=this.ac!,source=ac.createBufferSource(),filter=ac.createBiquadFilter()
    const level=ac.createGain(),pan=ac.createStereoPanner()
    source.buffer=this.noise!;source.loop=true
    filter.type=type;filter.Q.value=q
    level.gain.value=0
    source.connect(filter).connect(level).connect(pan).connect(bus)
    source.start(0,this.random()*3)
    return {source,filter,level,pan}
  }
  /** Short resonant modes for solid impacts, engine noise and wildlife calls. */
  private resonator(bus:AudioNode,freq:number,end:number,vol:number,duration:number,pan=0,delay=0,attack=.001,type:OscillatorType='sine'){
    const ac=this.ac!,t=ac.currentTime+delay,src=ac.createOscillator(),level=ac.createGain(),out=ac.createStereoPanner()
    src.type=type;src.frequency.setValueAtTime(freq,t)
    src.frequency.exponentialRampToValueAtTime(end,t+duration)
    out.pan.value=clamp(pan,-1,1)
    level.gain.setValueAtTime(0,t)
    level.gain.linearRampToValueAtTime(vol,t+attack)
    level.gain.exponentialRampToValueAtTime(.00001,t+duration)
    src.connect(level).connect(out).connect(bus)
    src.start(t);src.stop(t+duration+.01)
  }
  private burst(bus:AudioNode,freq:number,vol:number,duration:number,pan=0,delay=0,attack=.002){
    const ac=this.ac!,t=ac.currentTime+delay,src=ac.createBufferSource(),filter=ac.createBiquadFilter()
    const level=ac.createGain(),out=ac.createStereoPanner()
    src.buffer=this.noise!;src.loop=true
    filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=1.1
    out.pan.value=clamp(pan,-1,1)
    level.gain.setValueAtTime(0,t);level.gain.linearRampToValueAtTime(vol,t+attack)
    level.gain.exponentialRampToValueAtTime(.00001,t+duration)
    src.connect(filter).connect(level).connect(out).connect(bus)
    src.start(t,this.random()*2.9);src.stop(t+duration+.014)
  }
  effect(e:PhysicsEvent,place:Place){
    const bus=this.effects
    if(!this.ac||!bus||this.ac.state!=='running')return
    const amount=clamp(Math.sqrt(e.energy/7),.12,1)
    const pan=clamp(e.x/12,-.63,.63)
    const tap=(f:number,level:number,delay=0)=>{
      this.resonator(bus,f,f*.72,.19*level,.134,pan,delay)
      this.resonator(bus,f*3.04,f*2.7,.063*level,.048,pan,delay)
      this.burst(bus,3200,.29*level,.068,pan,delay)
      if(place==='wadi')for(let j=1;j<=3;j++)this.resonator(bus,f*.86,f*.74,level*.15*.43**j,.24,pan*(j%2?-1:1),delay+.113*j,.012)
    }
    switch(e.kind){
      case 'hit':tap(613+275*amount,.46+.7*amount);break
      case 'bank':
        tap(e.material==='wood'?384:e.material==='stone'?732:e.material==='brass'?1196:223,amount)
        if(e.material==='brass')this.resonator(bus,3247,3182,.022*amount,.36,pan)
        break
      case 'land':tap(e.material==='stone'?652:237,amount*.79);this.burst(bus,900,amount*.36,.13,pan);break
      case 'lip':tap(891,.34*amount);break
      case 'cup':
        tap(528,.62)
        this.resonator(bus,332,209,.126,.32,pan,.012)
        tap(1275,.73,.053);tap(629,.53,.127);tap(734,.36,.19)
        this.burst(bus,1536,.134,.16,pan,.094)
        break
      case 'splash':
        this.burst(bus,612,.43,.72,pan,0,.026)
        this.burst(bus,2994,.18,.81,pan,.045,.086)
        for(let j=0;j<12;j++){
          const f=330+this.random()*1198
          this.resonator(bus,f,f*2,.035,.15,pan+.22*Math.sin(j),.13+this.random()*.32,.006)
        }
    }
  }
  private detail(place:Place,pan:number){
    const bus=this.ambient!,rnd=this.random
    switch(place){
      case 'tylosand':
        for(let i=0;i<3;i++){
          this.resonator(bus,1340+i*53,1960,.034,.38,pan,i*.34,.13)
          this.resonator(bus,1820,932,.029,.48,pan,i*.34+.126,.062)
        }
        return 9+rnd()*7
      case 'vik':
        this.burst(bus,2800,.102,1,pan,0,.14)
        for(let i=0;i<5;i++)this.burst(bus,390+i*46,.22,.11,pan,.087*i)
        return 1.8+rnd()*2.6
      case 'stockholm':case 'krabi':{
        const f=place==='krabi'?71:47
        for(let i=0;i<4;i++)this.resonator(bus,f*(1+i),f*(.79+i),.047/(i+1),6.1,pan,.021*i,1.34,'triangle')
        this.burst(bus,546,.16,5.33,pan,1,1.66)
        if(place==='stockholm')this.resonator(bus,336,331,.043,2.1,pan,1,.22)
        else for(let j=0;j<3;j++)this.resonator(bus,2520,3160,.014,.23,-pan,3.44+j*.16,.056)
        return 10+rnd()*6
      }
      case 'kinderdijk':
        this.resonator(bus,226,378,.041,.44,pan,0,.033,'triangle')
        this.burst(bus,216,.2,.26,pan,.038)
        this.resonator(bus,139,92,.074,.18,pan,.24)
        return 1.58
      case 'madeira':
        this.burst(bus,1737,.088,3.78,pan,.05,1.37)
        for(let i=0;i<4;i++)this.resonator(bus,2810+410*rnd(),2303,.014,.286,-pan,.113*i,.032)
        return 5.2+rnd()*5
      case 'wadi':
        this.burst(bus,226,.29,5.76,pan,.23,1.32)
        this.resonator(bus,158,183,.024,4.19,-pan,0,1.38)
        return 5+rnd()*4
      case 'kyoto':
        for(let i=0;i<12;i++){
          const f=931+600*rnd()
          this.resonator(bus,f,f*1.72,.013,.081,pan*.84,rnd()*1.28,.006)
        }
        return 1.12+rnd()*.27
      case 'singapore':
        this.resonator(bus,109,66,.033,4,pan,.01,.87,'triangle')
        this.burst(bus,971,.054,3.12,-pan,.21,.76)
        return 1.2+rnd()*3
    }
  }
  update(env:Conditions,climate:Climate,ball:Ball,prefs:Preferences,paused:boolean,yaw:number){
    const ac=this.ac
    if(!ac||ac.state!=='running')return
    const now=ac.currentTime
    if(now-this.last<.029)return
    this.last=now
    const {seconds,wind}=climate
    const active=paused||prefs.muted?0:1
    fade(this.ambient!.gain,active*prefs.ambient,now)
    fade(this.effects!.gain,active*prefs.effects,now,.022)
    const {place}=env
    if(place!==this.place){this.place=place;this.next=now+.34}
    const [freq,amount,period]=landscape[place],wave=.5-.5*Math.cos(seconds*Math.PI*2/period)
    const bed=this.bed!,breeze=this.wind!,rollSound=this.roll!
    fade(bed.filter.frequency,freq*(.61+wave*.74),now)
    fade(bed.level.gain,amount*(.47+wave),now)
    fade(bed.pan.pan,.24*Math.cos(seconds*.43),now)
    fade(breeze.pan.pan,Math.sin((wind.bearing-yaw)*DEG)*.88,now)
    fade(breeze.filter.frequency,177+42*wind.speed,now)
    fade(breeze.level.gain,Math.min(.216,.021*wind.speed),now)
    const speed=ball.ground?clamp(speedOf(ball)/8.8,0,1):0
    const [tone,loudness]=roll[ball.surface]
    fade(rollSound.level.gain,loudness*Math.sqrt(speed),now,.024)
    fade(rollSound.filter.frequency,tone*(.72+speed*2.8),now)
    fade(rollSound.source.playbackRate,.21+speed*1.49,now)
    if(active&&now>=this.next&&prefs.ambient>0)this.next=now+this.detail(place,this.random()*1.68-.84)
  }
  dispose(){
    this.stop.abort()
    if(this.ac)void this.ac.close().catch(()=>{})
    this.ac=undefined
  }
}
