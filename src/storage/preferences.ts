import type {ControlStyle} from '../input/controls'
import type {Assist} from '../input/guide'
import type {Quality} from '../render/types'
export interface Preferences {
  language:'sv'|'en'
  assist:Assist
  quality:Quality
  controls:ControlStyle
  side:'left'|'right'
  sensitivity:number
  effects:number
  ambient:number
  muted:boolean
  reduced:boolean
  ghosts:boolean
  tips:boolean
  comments:boolean
  autoReplay:boolean
}
const key='ngputt.preferences.v1'
export function preferences():Preferences{
  const fallback:Preferences={
    language:navigator.language.toLowerCase().startsWith('sv')?'sv':'en',assist:'line',quality:'auto',controls:'pull',side:'right',sensitivity:1,
    effects:.72,ambient:.44,muted:false,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,ghosts:true,tips:true,comments:true,autoReplay:true
  }
  try{return {...fallback,...JSON.parse(localStorage.getItem(key)??'{}')}}catch{return fallback}
}
export function savePreferences(p:Preferences){
  try{localStorage.setItem(key,JSON.stringify(p));return true}catch{return false}
}
