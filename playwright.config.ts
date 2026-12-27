import {defineConfig} from '@playwright/test'
const port=4187
const root=process.env.BASE_PATH??'/'
const baseURL=process.env.GAME_URL??'http://127.0.0.1:'+port+root
export default defineConfig({
  testDir:'tests/browser',
  workers:1,
  timeout:180000,
  expect:{timeout:28000},
  retries:0,
  reporter:'list',
  use:{baseURL,actionTimeout:24000,locale:'en-GB',hasTouch:true,viewport:{width:840,height:550},screenshot:'only-on-failure',trace:'retain-on-failure'},
  projects:[
    {name:'chromium',use:{browserName:'chromium',launchOptions:{
      executablePath:process.env.CHROMIUM_BIN,
      args:process.env.SOFTWARE_GL?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]
    }}},
    {name:'webkit',use:{browserName:'webkit'}},
  ],
  webServer:process.env.GAME_URL?undefined:{command:'npm run preview -- --port '+port+' --strictPort',url:baseURL,reuseExistingServer:!process.env.CI,timeout:60000},
})
