import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deviceKind } from '../src/input/display'
import {
  afterStall,
  cutFor,
  dimensions,
  movieOrder,
  resolution,
  sizesFor,
  type CinemaScreen,
} from '../src/premiere/renditions'

const imac: CinemaScreen = { width: 2560, height: 1440, density: 2 }
const phone: CinemaScreen = { width: 390, height: 844, density: 3 }

test('Select an optically suitable first file. Never fetch 4K for a portrait handset', () => {
  for (const [width, height, density, expected] of [
    [320, 568, 2, 720],
    [390, 844, 3, 1080],
    [844, 390, 3, 1440],
    [1024, 1366, 2, 1080],
    [1280, 720, 1, 720],
    [1920, 1080, 1, 1080],
    [2560, 1440, 1, 1440],
    [2560, 1440, 2, 2160],
    [5120, 2880, 1, 2160],
  ] as const) {
    const screen = { width, height, density }
    assert.equal(resolution(screen), expected, width + '×' + height)
    assert.equal(cutFor(screen), width >= height ? 'wide' : 'tall')
  }
  assert.equal(resolution(phone, 2160), 1080)
  assert.equal(resolution({ ...imac, effectiveType: '3g' }), 720)
  assert.equal(resolution({ ...imac, downlink: 4.2 }), 1080)
  assert.equal(resolution({ ...imac, downlink: 7 }), 1440)
  assert.equal(resolution({ ...imac, downlink: 10 }), 2160)
  assert.equal(resolution({ ...imac, saveData: true }), 720)
  assert.equal(resolution({ ...imac, downlink: 1.9 }, 1440), 1440)
})
test('Keep the alternate codec next to the selected resolution, with HD as the last resort', () => {
  assert.deepEqual(
    movieOrder(imac, 'auto', () => true).map((f) => f.name),
    ['wide-2160.mp4', 'wide-2160.webm', 'wide-720.mp4', 'wide-720.webm'],
  )
  assert.deepEqual(
    movieOrder(phone, 'auto', (type) => type.startsWith('video/webm')).map((f) => f.name),
    ['tall-1080.webm', 'tall-720.webm'],
  )
  assert.equal(
    movieOrder(imac, 'auto', (type) => type.includes('avc1.640028'))[0]?.name,
    'wide-1080.mp4',
  )
  assert.deepEqual(
    movieOrder(imac, 'auto', () => false),
    [],
  )
  for (const layout of ['wide', 'tall'] as const) {
    for (const n of sizesFor(layout)) {
      const [width, height] = dimensions(layout, n)
      assert.equal(Math.max(width, height) / Math.min(width, height), 16 / 9)
      assert.equal((width % 2) + (height % 2), 0)
    }
  }
})
test('Recover a stalled baseline movie on a different supported decoder, then stop', () => {
  const files = movieOrder(imac, 'auto', () => true)
  assert.equal(afterStall(files, 0), 2)
  assert.equal(afterStall(files, 1), 3)
  assert.equal(afterStall(files, 2), 3)
  assert.equal(afterStall(files, 3), -1)
  const hd = movieOrder(phone, 720, () => true)
  assert.equal(afterStall(hd, 0), 1)
  assert.equal(afterStall(hd, 1), -1)
  const mixed = movieOrder(imac, 'auto', (t) => t.includes('vp9') || t.includes('avc1.640033'))
  assert.equal(mixed[afterStall(mixed, 0)].name, 'wide-720.webm')
})
test('Distinguish desktop Safari, iPad desktop browsing and other handheld devices', () => {
  const apple = {
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15',
    platform: 'MacIntel',
    maxTouchPoints: 0,
  }
  assert.equal(deviceKind(apple), 'desktop')
  assert.equal(deviceKind({ ...apple, maxTouchPoints: 5 }), 'apple')
  assert.equal(deviceKind({ ...apple, platform: 'iPhone' }), 'apple')
  const linux = { platform: 'Linux', userAgent: 'Chrome', maxTouchPoints: 1 }
  assert.equal(deviceKind(linux), 'desktop')
  assert.equal(deviceKind(linux, true), 'handheld')
  assert.equal(deviceKind({ ...apple, maxTouchPoints: 1 }, true), 'apple')
  assert.equal(deviceKind({ ...linux, userAgentData: { mobile: true } }), 'handheld')
  assert.equal(deviceKind({ ...linux, userAgent: 'Android 16 Tablet' }), 'handheld')
})
