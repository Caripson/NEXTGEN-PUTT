import {lazy,Suspense,useEffect,useRef,useState,useSyncExternalStore} from 'react'
import {createRoot} from 'react-dom/client'
import {Game} from './game'
import {Home,Logo} from './ui/Home'
import {Play,Pause,End} from './ui/Play'
import {Settings} from './ui/Settings'
import './ui/style.css'
const Gallery=lazy(()=>import('./ui/Library').then(m=>({default:m.Gallery})))
const Editor=lazy(()=>import('./ui/Editor').then(m=>({default:m.Editor})))
function App(){
  const [g]=useState(()=>new Game())
  const canvas=useRef<HTMLCanvasElement>(null)
  useSyncExternalStore(g.subscribe,g.snapshot)
  useEffect(()=>{
    g.init(canvas.current!)
    return ()=>g.dispose()
  },[g])
  const t=g.lang
  return <div className={g.prefs.reduced?'reduce':''}>
    <canvas id="world" ref={canvas} aria-label="NEXTGEN PUTT 3D"/>
    {g.error?<div className="splash"><Logo/><p>{g.error}</p><button className="primary" onClick={()=>location.reload()}>{t.retry}</button></div>
    :g.loading?<div className="splash"><Logo/><progress max={1} value={g.progress}/><span>{t.loading} · {Math.round(g.progress*100)}%</span></div>
    :g.screen==='home'?<Home g={g}/>
    :g.screen==='library'?<Suspense fallback={<div className="shade">{t.loading}</div>}><Gallery g={g}/></Suspense>
    :g.screen==='studio'?<Suspense fallback={<div className="shade">{t.loading}</div>}><Editor g={g}/></Suspense>
    :g.screen==='pause'?<Pause g={g}/>
    :g.screen==='settings'?<Settings g={g}/>
    :g.round?.stage==='final'&&!g.transition?<End g={g}/>
    :<Play g={g}/>}
  </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
