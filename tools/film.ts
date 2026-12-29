import { returningProfile } from './test-profile'
/** Capture a guided playthrough of the shipping build. Only the captions and
 * pointer live in the surrounding document. Every action is performed in the UI.
 * Set STRIDE=15 to preview two frames per second, ONLY=02 to retake a chapter.
 * Playwright steps virtual time at 30 Hz. Filming time is not a GPU benchmark. */
import { webkit, type Locator, type Frame } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { deadZone, exponent } from '../src/input/pull'

const {
  GAME_URL = 'http://127.0.0.1:4187/',
  OUTPUT = '.artifacts/film',
  DETAIL = 'high',
  ONLY = '',
  STRIDE = '1',
} = process.env
const base = new URL(GAME_URL)
assert.ok(base.pathname.endsWith('/') && ['localhost', '127.0.0.1'].includes(base.hostname))
const stride = Number(STRIDE)
assert.ok(Number.isInteger(stride) && stride > 0 && stride <= 15)
const url = (end: string) => new URL(end, base).href
await mkdir(OUTPUT, { recursive: true })
const engine = await webkit.launch()
const p = await engine.newPage({
  locale: 'sv-SE',
  viewport: { width: 1280, height: 720 },
  hasTouch: true,
})
const w = 1280,
  h = 632
p.setDefaultTimeout(60000)
const errors: string[] = []
p.on('pageerror', (e) => errors.push(String(e)))
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
p.on('response', (r) => {
  if (r.status() >= 400 || new URL(r.url()).origin !== base.origin)
    errors.push(r.status() + ' ' + r.url())
})
const shell = `<!doctype html><meta charset=utf-8><title>NEXTGEN PUTT</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#fffbef;background:#062839;font-family:-apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif}
iframe{display:block;width:${w}px;height:${h}px;border:0}
footer{height:88px;display:flex;align-items:center;padding:0 40px;gap:24px;background:linear-gradient(95deg,#093347,#092533);border-top:1px solid #40737b}
label{color:#77f1da;font-size:18px;letter-spacing:1.9px;font-weight:770;text-transform:uppercase}
i{border-left:1px solid #508b93;height:32px}
strong{font-size:27px;font-weight:610;letter-spacing:-.4px}
aside{margin-left:auto;font-style:italic;display:flex;gap:5px;font-weight:920;font-size:22px;letter-spacing:-.6px}
aside span{color:#ff735d}
#finger{pointer-events:none;position:absolute;z-index:10;left:-80px;top:-80px;width:34px;height:34px;transform:translate(-50%,-50%);border:3px solid #fff;border-radius:100%;background:#c9fff636;box-shadow:0 1px 5px #031618a0,0 0 0 1px #07374570 inset}
#finger.press{box-shadow:0 1px 4px #031618a0,0 0 0 6px #65f8d340;background:#cefff321}
#finger.ball{visibility:hidden}
</style>
<iframe title="Spel"></iframe><div id=finger></div>
<footer><label></label><i></i><strong></strong><aside>NEXTGEN <span>PUTT</span></aside></footer>`
let game: Frame
let chapter = '00',
  index = 0
let x = -80,
  y = -80,
  down = false
const captions: { frame: number; name: string; text: string }[] = []
const format = (n: number) => String(n).padStart(5, '0')
const btn = (name: string) => game.getByRole('button', { name, exact: true })
async function step(ms: number) {
  await p.clock.fastForward(ms)
}
async function setup() {
  await p.route(url('demo.html'), (route) =>
    route.fulfill({ contentType: 'text/html; charset=UTF-8', body: shell }),
  )
  const t = new Date('2026-01-02T18:00:00Z')
  await p.clock.install({ time: t })
  await p.clock.pauseAt(new Date(t.getTime() + 2000))
  // A virtual frame may not draw anything when the editor or results
  // are idle. Retain the last drawing for WebKit's snapshot API. This
  // affects the recording profile only and never the shipping renderer.
  await p.addInitScript(returningProfile)
  await p.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, {
      apply(target, canvas, args) {
        if (canvas.id === 'world' && args[0] === 'webgl2')
          args[1] = { ...args[1], preserveDrawingBuffer: true }
        return Reflect.apply(target, canvas, args)
      },
    })
  })
  await p.goto(url('demo.html'))
  await p.evaluate(
    (quality) =>
      localStorage.setItem(
        'ngputt.preferences.v1',
        JSON.stringify({
          quality,
          language: 'sv',
          tips: false,
          muted: true,
          autoReplay: false,
          reduced: false,
        }),
      ),
    DETAIL,
  )
  game = p.frames()[1]
}
async function waitReady(node: Locator) {
  for (let j = 0; j < 320; j++) {
    if ((await node.isVisible()) && (await node.isEnabled())) return
    await step(33)
    if (j % 8 === 0) await p.waitForTimeout(30)
    assert.deepEqual(errors, [])
  }
  throw Error('Not ready ' + node)
}
async function warm(count = 30) {
  for (let j = 0; j < count; j++) await step(33)
}
async function open(query: string) {
  await game.goto(url('play/' + query), { waitUntil: 'domcontentloaded' })
  await waitReady(
    query.startsWith('?studio=')
      ? game.locator('.edit-surface')
      : query === '?studio'
        ? game.locator('.library-tabs')
        : btn('Snabbspel'),
  )
  await warm()
}
async function caption(name: string, text: string) {
  console.log(chapter, index, name, text)
  captions.push({ frame: index, name, text })
  await p.evaluate(
    ([n, s]) => {
      document.querySelector('label')!.textContent = n
      document.querySelector('strong')!.textContent = s
    },
    [name, text],
  )
}
async function pointer(px = -80, py = -80) {
  x = px
  y = py
  await p.evaluate(
    ([a, b, press]) => {
      const f = document.getElementById('finger')!
      f.style.left = a + 'px'
      f.style.top = b + 'px'
      f.classList.toggle('press', Boolean(press))
    },
    [x, y, Number(down)],
  )
}
async function frame() {
  await step((index + 1) % 3 === 0 ? 34 : 33)
  // Remove only the progress screen and lazy route fallback. Keep the
  // actual countdown, results and human handoff in the recording.
  for (let j = 0; await game.locator('main.splash, .viewport + div.shade').count(); j++) {
    assert.ok(j < 360, 'Stuck loading the next view')
    assert.deepEqual(errors, [])
    await step(33)
    if (j % 8 === 0) await p.waitForTimeout(30)
  }
  if (index % stride === 0) {
    assert.deepEqual(errors, [])
    if (!(index % 30)) {
      const ready = await game.evaluate(() => {
        const gl = document.querySelector<HTMLCanvasElement>('#world')?.getContext('webgl2')
        return gl && !gl.isContextLost() && gl.getContextAttributes()?.preserveDrawingBuffer
      })
      assert.ok(ready, 'WebGL capture unavailable')
    }
    await p.screenshot({ path: OUTPUT + '/' + chapter + '-' + format(index) + '.jpg', quality: 94 })
  }
  index++
}
async function hold(n: number) {
  for (let i = 0; i < n; i++) await frame()
}
async function move(to: { x: number; y: number }, n = 12) {
  const startX = x < 0 ? to.x : x,
    startY = y < 0 ? to.y : y
  for (let i = 1; i <= n; i++) {
    const t = i / n,
      f = t * t * (3 - 2 * t)
    await pointer(startX + (to.x - startX) * f, startY + (to.y - startY) * f)
    await p.mouse.move(x, y)
    await frame()
  }
}
async function middle(node: Locator) {
  await waitReady(node)
  const b = await node.boundingBox()
  if (!b) throw Error('Missing target ' + node)
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}
async function press() {
  await p.mouse.down()
  down = true
  await pointer(x, y)
}
async function up() {
  await p.mouse.up()
  down = false
  await pointer(x, y)
}
async function tap(node: Locator, travel = 12, delay = 8) {
  await move(await middle(node), travel)
  await press()
  await hold(4)
  await up()
  await hold(delay)
}
async function pull(strength: number, steer = false) {
  const pos = await middle(game.locator('[data-ball-pull]'))
  const distance = Math.min(h * 0.28, h - 42 - pos.y)
  const travel = deadZone + (distance - deadZone) * strength ** (1 / exponent)
  await move(pos, 13)
  await press()
  await p.locator('#finger').evaluate((el) => el.classList.add('ball'))
  await hold(6)
  const destination = { x: pos.x, y: pos.y + travel }
  await move(destination, steer ? 38 : 29)
  const slider = game.locator('[data-ball-pull]')
  const percent = Number(await slider.getAttribute('aria-valuenow'))
  assert.ok(Math.abs(percent - strength * 100) < 3)
  if (steer) {
    await hold(8)
    await caption('Sikta', 'Dra i sidled för att ändra vinkeln med samma kraft.')
    await move({ ...destination, x: pos.x - 46 }, 26)
    assert.ok(parseFloat((await game.locator('.grip-heading').innerText()).replace(',', '.')) > 5)
    assert.equal(Number(await slider.getAttribute('aria-valuenow')), percent)
    await hold(10)
    // Account for perspective using the public bearing readout. A horizontal
    // pixel in a low camera does not mean one degree on the course.
    const shown = parseFloat((await game.locator('.grip-heading').innerText()).replace(',', '.'))
    const nudge = (46 * Math.tan(Math.PI / 180)) / Math.tan((shown * Math.PI) / 180)
    await move({ ...destination, x: Math.round(pos.x + nudge) }, 34)
    const release = parseFloat((await game.locator('.grip-heading').innerText()).replace(',', '.'))
    console.log('Final bearing', release, 'power', percent, 'X', x, 'Y', y)
    assert.ok(Math.abs(release + 1) < 0.25)
    assert.equal(Number(await slider.getAttribute('aria-valuenow')), percent)
    await caption('Slå', 'Släpp för att slå. För bollen till start för att avbryta.')
    await hold(22)
  } else await hold(14)
  const bearing = (await game.locator('.grip-heading').innerText()).replace('-', '−')
  await up()
  await pointer()
  await p.locator('#finger').evaluate((el) => el.classList.remove('ball'))
  return bearing + ' och ' + String(percent).replace('.', ',')
}
async function shot() {
  await open('')
  await caption('Krabi', 'Välj Snabbspel för att börja på bryggan.')
  await hold(39)
  await tap(btn('Snabbspel'))
  await hold(22)
  await caption('Kraft', 'Dra bakåt. Ju fler pilar som tänds, desto hårdare blir slaget.')
  const power = await pull(0.8, true)
  await hold(24)
  await caption('Hoppet', 'I den här vinden provar vi ' + power + ' % kraft.')
  let light = false
  for (let i = 0; i < 220 && !(await btn('Nästa hål').isVisible()); i++) {
    if (!light && (await game.locator('.end-salute').isVisible())) {
      light = true
      await caption('I koppen', 'Njut av fyrverkerierna eller tryck på pilen för att gå vidare.')
    }
    await frame()
  }
  assert.ok(light, 'The cup camera and skip button should be visible before advancing')
  if (!(await btn('Nästa hål').isVisible())) throw Error('Missed cup in this wind. Try again.')
  await caption('Nästa hål', 'Snabbspel går vidare efter fem sekunder. Tryck för att stanna.')
  for (
    let i = 0;
    i < 225 &&
    !(await game.locator('.course-title').filter({ hasText: 'West Coast Welcome' }).isVisible());
    i++
  )
    await frame()
  assert.ok(await game.locator('.course-title').filter({ hasText: 'West Coast Welcome' }).isVisible())
  await waitReady(game.locator('[data-ball-pull]'))
  await caption('Tylösand', 'Nu är det dags för nästa utslag.')
  await hold(52)
}
async function pendulum() {
  await open('')
  await caption('Pendel', 'Välj Inställningar och öppna Styrning.')
  await hold(24)
  await tap(btn('Inställningar'))
  await tap(btn('Styrning'))
  await tap(btn('Pendel'))
  await caption('Tajming', 'Välj Pendel för att också styra slaget med tajming.')
  await hold(59)
  await tap(btn('Stäng'))
  await caption('Tylösand', 'Vi börjar vid havet på Världstourens första hål.')
  await tap(btn('Världstour'))
  await tap(btn('Starta tour'))
  await hold(62)
  await caption('Sikta', 'Ställ in riktningen. Dra sedan bollen bakåt för kraft.')
  const grip = game.locator('[data-ball-pull]')
  await waitReady(grip)
  await hold(22)
  const pos = await middle(grip)
  await move(pos, 16)
  await press()
  await p.locator('#finger').evaluate((el) => el.classList.add('ball'))
  await hold(6)
  const reach = await game.locator('.grip-scale').evaluate((el) => (el as HTMLElement).offsetHeight)
  const travel = deadZone + (reach - deadZone) * 0.56 ** (1 / exponent)
  await move({ x: pos.x, y: pos.y + travel }, 39)
  const level = await grip.getAttribute('aria-valuenow')
  const mark = grip.locator('.timing-window')
  await caption('Håll kvar', 'Följ markören. Den gröna mitten ger ett rakt slag.')
  await hold(83)
  await caption('Släpp', 'Vänta på nästa passage och släpp i mittfältet.')
  await hold(42)
  for (let i = 0; i < 42 && Math.abs(Number(await mark.getAttribute('data-phase'))) > 0.065; i++)
    await frame()
  assert.equal(await mark.getAttribute('data-centred'), 'true')
  assert.equal(await grip.getAttribute('aria-valuenow'), level)
  console.log('Timed release', level, await game.locator('.grip-heading').innerText())
  await up()
  await pointer()
  await p.locator('#finger').evaluate((el) => el.classList.remove('ball'))
  await hold(21)
  await caption('Bollspår', 'Det korta färgspåret följer bollen över krönet.')
  for (let i = 0; i < 198 && !(await game.locator('.toast.holed').isVisible()); i++) await frame()
  assert.ok(await game.locator('.toast.holed').isVisible(), 'Retake the timed putt in a new wind')
  await caption('Spela igen', 'Välj Dra och släpp för att spela utan pendel.')
  await hold(76)
}
async function learn() {
  await open('?studio=learn')
  await caption('Bygg med guiden', 'Tryck ut start, sväng och kopp på kartan.')
  await hold(28)
  for (const i of [1, 2, 3]) {
    const pin = game.locator('.edit-surface text[font-size="18"]').filter({ hasText: String(i) })
    await waitReady(pin)
    const target = await pin.evaluate((e) => ({
      x: Number(e.getAttribute('x')),
      y: Number(e.getAttribute('y')) - 6,
    }))
    await move(target, 15)
    await press()
    await hold(4)
    await up()
    await hold(9)
    assert.equal(await pin.count(), 0)
  }
  await tap(btn('Bygg'), 18, 12)
  await caption('Miljö', 'Kanta banan med palmer eller måla längs stranden.')
  await tap(btn('Kanta banan'), 17, 13)
  await pointer()
  await hold(45)
  await tap(btn('Nästa'), 10, 21)
  await caption('Hinder', 'Prova ett grottvalv. Byt till en pendel med ett tryck.')
  await tap(btn('Grotta'), 19, 13)
  await pointer()
  await hold(35)
  await tap(btn('Pendel'), 11, 10)
  await pointer()
  await hold(29)
  await caption('Provspela', 'Testa från bollens höjd innan du bygger vidare.')
  await tap(btn('Provspela'), 12, 2)
  await pointer()
  await waitReady(game.locator('[data-ball-pull]'))
  await hold(50)
  await pull(0.56)
  await hold(70)
}

async function draw() {
  await open('?studio')
  await btn('Mallar').click()
  await game.locator('.tile').filter({ hasText: 'Tom bana' }).click()
  await waitReady(btn('Rita bana'))
  await warm()
  await caption('Rita bana', 'Välj en tom bana och rita hela vägen med ett streck.')
  await tap(btn('Rita bana'), 18, 20)
  const start = { x: 499, y: 507 }
  await move(start, 17)
  await press()
  for (let j = 1; j <= 75; j++) {
    const t = j / 75
    await pointer(start.x + 92 * Math.sin(t * Math.PI * 2), start.y - 403 * t)
    await p.mouse.move(x, y)
    await frame()
  }
  await up()
  await hold(14)
  await pointer()
  await caption('Frihand', 'Tryck på Bygg. Sedan kan du flytta varje del.')
  await tap(game.getByRole('switch', { name: 'Visa mitt streck' }), 13, 26)
  await tap(btn('Bygg'), 16, 23)
  await tap(btn('3D'), 15, 20)
  await pointer()
  await hold(36)
}
async function light() {
  await open('?studio=temple')
  await btn('3D').click()
  await warm()
  await btn('Visa hela banan').click()
  await warm()
  await caption('Soltemplet', 'Välj Ljus och vind eller tryck W för att se från bollen.')
  await hold(52)
  await p.keyboard.press('w')
  await hold(53)
  await caption('Ljus', 'Flytta solen och prova hur skuggorna faller över greenen.')
  await tap(btn('Kvällssol'), 14, 12)
  await tap(btn('Framför mig'), 14, 23)
  const compass = game.getByRole('slider', { name: 'Ljusriktning' })
  const pt = await middle(compass)
  await move({ x: pt.x, y: pt.y - 30 }, 13)
  await press()
  for (let j = 1; j <= 48; j++) {
    const a = (1.44 * j) / 48
    await pointer(pt.x + 30 * Math.sin(a), pt.y - 30 * Math.cos(a))
    await p.mouse.move(x, y)
    await frame()
  }
  await up()
  await pointer()
  await hold(24)
  await caption('Himmel', 'Tänd norrskenet och dölj reglagen för en fri vy.')
  await tap(btn('Norrsken'), 11, 18)
  await tap(btn('Dölj reglage'), 11, 8)
  await move({ x: 704, y: 420 }, 13)
  await press()
  await move({ x: 589, y: 332 }, 37)
  await up()
  await pointer()
  await hold(43)
}
async function timing() {
  await open('?studio=pendelbron')
  await btn('Hindertider').click()
  await waitReady(game.locator('.drive-list'))
  await warm()
  await caption('Hindertider', 'Turkos visar när bollen får plats vid varje hinder.')
  await tap(btn('Spela'), 16, 10)
  await pointer()
  await hold(88)
  await p.keyboard.press('Escape')
  await hold(9)
  await caption('Slaganalys', 'Prova ett slag på Pendelbron. Ändra kraft och riktning.')
  await tap(btn('Slaganalys'), 15, 12)
  const field = async (name: string, n: number) => {
    const el = game.getByRole('textbox', { name, exact: true })
    await tap(el, 14, 2)
    await el.fill(String(n))
    await el.press('Enter')
    await hold(18)
  }
  await field('Kraft', 56)
  await field('Riktning', -0.6)
  await waitReady(game.locator('.draw-status').filter({ hasText: 'I koppen!' }))
  await pointer()
  await hold(23)
  await caption('Slagkarta', 'Jämför 81 olika slag. Bockarna visar vilka som gick i.')
  await tap(btn('Slagkarta'), 10, 20)
  const grid = game.getByLabel('Jämför', { exact: true })
  await move(await middle(grid), 10)
  await grid.selectOption('timing')
  await pointer()
  await waitReady(game.locator('.spread-summary strong').filter({ hasText: '31 / 81' }))
  await hold(76)
}
async function playTogether() {
  await open('?studio=lotusdammen')
  await btn('3D').click()
  await warm()
  await btn('Visa hela banan').click()
  await warm()
  await caption('Dela', 'Under Kontroll kan du dela en länk eller utmana en vän.')
  await hold(36)
  await tap(btn('Kontroll'), 11, 15)
  await move(await middle(btn('Dela länk')), 16)
  await hold(26)
  await tap(btn('Utmana en vän'), 12, 3)
  await pointer()
  await waitReady(btn('Starta match'))
  await caption('Lokal match', 'Välj spelare och turas om på samma skärm.')
  const first = game.getByLabel('Namn 1', { exact: true })
  const second = game.getByLabel('Namn 2', { exact: true })
  await first.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await hold(20)
  for (const [el, label] of [
    [first, 'Mira'],
    [second, 'Ebbe'],
  ] as const) {
    await tap(el, 11, 3)
    await el.fill(label)
    await el.press('Enter')
    await hold(12)
  }
  await tap(btn('Starta match'), 18, 3)
  await pointer()
  const ready = btn('Jag är redo')
  await waitReady(ready.or(game.locator('[data-ball-pull]')).first())
  if (await ready.isVisible()) await tap(ready, 12, 4)
  await waitReady(game.locator('[data-ball-pull]'))
  await pointer()
  await caption('Din tur', 'Bygg ditt första hål på caripson.github.io/NEXTGEN-PUTT/')
  await hold(92)
}
/** A short tour of the effects with normal Studio playtests. Load each
 * location between takes so a cut never hides a simulated game frame. */
async function scenery() {
  const view = async (id: string) => {
    await open('?studio=' + id)
    await btn('Provspela').click()
    await waitReady(game.locator('[data-ball-pull]'))
    await warm(38)
    await pointer()
  }
  await view('neon-cascade')
  await caption('Tokyo', 'Regnet fångar ljuset från skyltarna. Se hur det följer vinden.')
  await hold(107)
  await view('aurora-pass')
  await caption('Lofoten', 'Snön lägger sig på öppna ytor och längs sargen.')
  await hold(93)
  await view('wadi')
  await caption('Wadi Rum', 'Se sanden i motljus. Följkameran svänger med bollen.')
  await hold(29)
  await pull(0.56)
  await hold(79)
  await view('krabi')
  await caption('Krabi', 'Vind vid kusten ger havsstänk. Vi provar ett kort hopp.')
  await hold(33)
  await pull(0.65)
  await hold(51)
  await caption('I vattnet', 'Bollen sjunker. Du får ett pliktslag och spelar från samma plats.')
  await hold(73)
  assert.equal(await game.getByTestId('strokes').textContent(), '2', 'Expected the Krabi water penalty')
  await open('')
  await caption('Grafik', 'Välj Inställningar. Auto anpassar bilden under spelet.')
  await hold(18)
  await tap(btn('Inställningar'), 14, 13)
  const automatic = game
    .locator('[data-choice="quality"]')
    .getByRole('button', { name: 'Auto', exact: true })
  await tap(automatic, 17, 8)
  assert.equal(await automatic.getAttribute('aria-pressed'), 'true')
  await pointer()
  await hold(28)
  await caption('Anpassa', 'Öppna Kamera, ljus och väder. Här kan du välja bort effekter.')
  await tap(game.locator('.display-options summary'), 16, 15)
  await pointer()
  // Use the real scroll area to reveal all three switches without
  // resizing the game viewport or cropping its resolution readout.
  const body = game.locator('.settings-scroll')
  const distance = await body.evaluate(
    (el) =>
      el.querySelector('details')!.getBoundingClientRect().top - el.getBoundingClientRect().top - 4,
  )
  for (let n = 1; n <= 24; n++) {
    await body.evaluate(
      (el, top) => (el.scrollTop = top),
      distance * (0.5 - 0.5 * Math.cos((n * Math.PI) / 24)),
    )
    await frame()
  }
  await hold(39)
  await caption('Upplösning', 'Sänk 3D-upplösningen för bättre flyt. Menyerna förblir skarpa.')
  const percent = game
    .locator('[data-choice="resolution"]')
    .getByRole('button', { name: '70%', exact: true })
  await tap(percent, 19, 15)
  await pointer()
  await hold(62)
  assert.equal(await percent.getAttribute('aria-pressed'), 'true')
}

async function edges() {
  await open('?studio=krabi')
  await caption('Krabi', 'Öppna en kopia. I Lager hittar du varje del av banan.')
  await hold(38)
  await tap(btn('Lager'), 17, 19)
  await caption('Välj en del', 'Hitta raksträckan vid start. De blå handtagen sitter på kanterna.')
  await tap(game.getByRole('searchbox', { name: 'Sök på banan' }), 15, 4)
  for (const key of 'rak') {
    await p.keyboard.type(key)
    await hold(7)
  }
  await p.keyboard.press('Enter')
  const locate = btn('Hitta Raksträcka 2')
  await locate.evaluate((node) => node.scrollIntoView({ block: 'nearest', behavior: 'instant' }))
  await hold(7)
  await tap(locate, 18, 23)
  await tap(btn('Egenskaper'), 15, 15)
  await pointer()
  await hold(30)
  const grip = (id: string) => game.locator('.edit-surface path[data-edge="' + id + '"]')
  async function drag(id: string, dx: number, dy: number) {
    const from = await middle(grip(id))
    await move(from, 18)
    await press()
    await hold(6)
    await move({ x: from.x + dx, y: from.y + dy }, 47)
    assert.equal(await game.locator('.edit-surface path[data-edge]').count(), 1)
    await hold(27)
    await up()
    await pointer()
    await hold(24)
  }
  await caption('Längd', 'Dra i änden. Avläs måttet på linjalen innan du släpper.')
  await drag('length-end', 0, -55)
  await caption('Bredd', 'Dra i sidan. Den motsatta kanten ligger kvar.')
  await drag('width-start', -49, 0)
  await caption('Ångra', 'Ett drag är ett steg. Ångra bredden och behåll längden.')
  await tap(btn('Ångra'), 16, 26)
  await tap(btn('3D'), 15, 24)
  await pointer()
  await hold(25)
  await caption('I 3D', 'Även från sidan kan du ändra måttet direkt på banan.')
  await drag('length-start', -8, 43)
  await caption('Provspela', 'Testa från bollens höjd. Originalet ligger kvar.')
  await tap(btn('Provspela'), 18, 6)
  await waitReady(game.locator('[data-ball-pull]'))
  await pointer()
  await hold(72)
}

async function run(id: string, task: () => Promise<void>) {
  if (ONLY && !ONLY.split(',').includes(id)) return
  chapter = id
  index = 0
  captions.length = 0
  await pointer()
  // Shorts are independent takes. Restore the initial choice after
  // the timing lesson so subsequent drags use the standard controls.
  if (id === '08' || id === '09') {
    await p.evaluate((quality) => {
      const key = 'ngputt.preferences.v1'
      const prefs = JSON.parse(localStorage.getItem(key) ?? '{}')
      localStorage.setItem(
        key,
        JSON.stringify({ ...prefs, controls: 'pull', quality, resolution: '100' }),
      )
    }, DETAIL)
  }
  await task()
  assert.deepEqual(errors, [])
  await writeFile(
    OUTPUT + '/' + chapter + '.json',
    JSON.stringify({ frames: index, stride, captions }, null, 2) + '\n',
  )
  console.log('Finished', id, index)
}
try {
  await setup()
  await run('01', shot)
  await run('02', learn)
  await run('03', draw)
  await run('04', light)
  await run('05', timing)
  await run('06', playTogether)
  if (ONLY) {
    await run('07', pendulum)
    await run('08', scenery)
    await run('09', edges)
  }
} catch (e) {
  console.error(errors)
  await p.screenshot({ path: OUTPUT + '/last.jpg', quality: 88 }).catch(() => {})
  throw e
} finally {
  await engine.close()
}
