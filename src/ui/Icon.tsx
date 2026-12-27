const paths={
  play:'M7 4v16l13-8z',
  pause:'M7.5 5v14m9-14v14',
  trophy:'M6 3h12v5c0 4-2.7 7-6 7s-6-3-6-7zM6 5H2c0 4 1 7 6 7m10-7h4c0 4-1 7-6 7m-4 3v5m-5 1h10',
  players:'M11 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM1.5 20v-1a6 5.5 0 0 1 12 0v1Zm13-16a3.5 3.5 0 0 1 0 7m2 3a5.8 5.8 0 0 1 5.5 6h-5.5',
  studio:'M4 20l1.2-5L17 3.2a1.6 1.6 0 0 1 2.2 0L21 5a1.6 1.6 0 0 1 0 2.2L9.1 19 4 20ZM14.5 5.8l4 4M5.2 15 9 19M4 3h6M4 3v6m4-6v2M14 21h7v-7m-3 7v-2',
  replay:'M4 10a8.6 8.6 0 1 1 1 7M4 4v6h6m.5-.5v6l5-3z',
  settings:'M9 3l.7-1h4.6L15 5l2 .9 2.6-.9 2.2 3.9-2 2.1v2l2 2.1-2.2 3.9-2.6-.9-2 .9-.7 3H9.7L9 19l-2-.9-2.6.9-2.2-3.9 2-2.1v-2l-2-2.1L4.4 5l2.6.9L9 5zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z',
  flag:'M5 22V2l14 5-14 5M2 22h7',
  chevron:'M9 5l7 7-7 7',left:'M15 5l-7 7 7 7',down:'M5 9l7 7 7-7',up:'M5 15l7-7 7 7',
  close:'M5 5l14 14M5 19 19 5',plus:'M4 12h16M12 4v16',minus:'M4 12h16',tick:'m4 12 5 5 11-11',
  arrow:'M3 12h17m-6-6 6 6-6 6',back:'M21 12H4m6-6-6 6 6 6',
  sound:'M3 9h4l5-4v14l-5-4H3zm12-1c2 2 2 6 0 8m3-11c4 4 4 10 0 14',
  mute:'M3 9h4l5-4v14l-5-4H3zm13 0 6 6m-6 0 6-6',
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20Z',
  location:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  camera:'M3 6h4l2-3h6l2 3h4q1 0 1 1v12q0 1-1 1H3q-1 0-1-1V7q0-1 1-1ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  target:'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM12 1v5m0 12v5M1 12h5m12 0h5M12 12h.01',
  wind:'M3 8h9a3 3 0 1 0-3-3m-7 7h17a3 3 0 1 0-3-3M5 16h9a3 3 0 1 1-3 3',
  compass:'M12 2 4 21l8-5 8 5z',
  home:'M2 11l10-9 10 9M5 9v12h5v-6h4v6h5V9',
  refresh:'M4 10a8.3 8.3 0 1 1 1 7M4 4v6h6',
  drag:'M2 12h20M6 8l-4 4 4 4M18 8l4 4-4 4',
  more:'M5 12h.01M12 12h.01M19 12h.01',
  skip:'M5 5v14l11-7zM19 5v14',
  fast:'M3 5v14l9-7zM12 5v14l9-7z',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v6M12 7h.01'
}
export type SymbolName=keyof typeof paths
export function Icon({name,size=22,className=''}:{name:SymbolName;size?:number;className?:string}){
  return <svg className={'icon '+className} width={size} height={size} viewBox="0 0 24 24" fill={['play','compass'].includes(name)?'currentColor':'none'} stroke="currentColor" strokeWidth={name==='pause'||name==='more'?3.8:1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>
}
