/** Capture the actual static application through public UI controls. Start preview first. */
import {mkdirSync} from 'node:fs'
import {webkit,chromium} from '@playwright/test'
import {places} from '../src/course/model'
const {WIDTH,HEIGHT,DETAIL,GAME_URL,OUTPUT,CHROMIUM_BIN,SOFTWARE_GL,ENGINE,ONLY}=process.env
const out=OUTPUT??'.artifacts/gallery'
mkdirSync(out,{recursive:true})
const browser=ENGINE==='chromium'?await chromium.launch({executablePath:CHROMIUM_BIN,args:SOFTWARE_GL?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]}):await webkit.launch()
const page=await browser.newPage({viewport:{width:Number(WIDTH??1120),height:Number(HEIGHT??680)},locale:'en-GB',hasTouch:true})
const errors:string[]=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
await page.addInitScript(quality=>localStorage.setItem('ngputt.preferences.v1',JSON.stringify({quality,language:'en',tips:false,autoReplay:false,muted:true})),DETAIL??'medium')
const button=(name:string)=>page.getByRole('button',{name,exact:true})
async function capture(name:string){
  await page.waitForTimeout(770)
  await page.screenshot({path:out+'/'+name+'.jpg',quality:92})
}
try{
  await page.goto(GAME_URL??'http://127.0.0.1:4187/',{waitUntil:'domcontentloaded'})
  await button('Quick Play').waitFor()
  await capture('menu')
  for(const [i,id] of places.entries()){
    if(ONLY&&!ONLY.split(',').includes(id))continue
    await button('Local Match').click()
    await page.getByLabel('Choose a hole').selectOption(String(i))
    await capture(id+'-preview')
    await button('Start match').click()
    await page.locator('[data-pull]').waitFor()
    await capture(id)
    await button('Change camera').click()
    await capture(id+'-overview')
    await button('Pause').click()
    await button('Main menu').click()
    console.log(id,errors)
  }
  if(errors.length)throw Error(errors.join('\n'))
}finally{await browser.close()}

