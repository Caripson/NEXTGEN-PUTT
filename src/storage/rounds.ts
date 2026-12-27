import type {Round} from '../rules/match'
import type {Hole} from '../course/model'
import type {Database} from './database'
import {readCourse} from '../course/format'
import {envelope} from '../course/model'

interface Journal {id:string;when:number;round?:Round}
interface Last {id:'last';hole:Hole}
const prefix='ngputt.match.v1.'
export function validateSave(value:unknown):value is Round{
  const r=value as Round|undefined
  if(!r||!Array.isArray(r.holes)||!Array.isArray(r.players)||!r.seats||!r.players[r.turn]||!r.holes[r.index])return false
  if(!['quick','tour','local','playoff'].includes(r.mode)||!['ready','moving','score','handoff'].includes(r.stage))return false
  if((r.stage==='moving')!==!!r.pending||r.seats.length!==r.players.length||r.order?.length!==r.players.length)return false
  if(!r.seats.every(s=>Number.isFinite(s.ball?.x+s.ball?.y+s.ball?.z)&&Number.isInteger(s.strokes)))return false
  try{for(const h of r.holes)readCourse(JSON.stringify(envelope([h])))}catch{return false}
  return true
}
export class RoundStore {
  private slots=new Map<string,Journal>()
  last?:Hole
  constructor(private db:Database,private onFailure:()=>void){}
  get saved(){
    return [...this.slots.values()].filter(e=>e.round).sort((a,b)=>b.when-a.when)[0]?.round
  }
  async open(){
    for(const id of ['quick','group']){
      const db=await this.db.get<Journal>('matches',id)
      let local:Journal|undefined
      try{
        const text=localStorage.getItem(prefix+id)
        if(text)local=JSON.parse(text)
      }catch{this.onFailure()}
      const journal=local&&(!db||local.when>=db.when)?local:db
      if(journal&&validateSave(journal.round)&&!this.slots.has(id))this.slots.set(id,journal)
    }
    const last=await this.db.get<Last>('matches','last')
    if(last&&!this.last)this.last=last.hole
  }
  remember(hole:Hole){
    this.last=structuredClone(hole)
    void this.db.put<Last>('matches',{id:'last',hole})
  }
  save(r:Round){
    if(r.mode==='test'||r.mode==='challenge')return
    const id=r.mode==='quick'?'quick':'group'
    const entry:Journal={id,when:Date.now(),round:r.stage==='final'?undefined:structuredClone(r)}
    this.slots.set(id,entry)
    // The synchronous journal survives a reload between pointerup and IDB commit.
    try{localStorage.setItem(prefix+id,JSON.stringify(entry))}catch{this.onFailure()}
    void this.db.put('matches',entry)
  }
}
