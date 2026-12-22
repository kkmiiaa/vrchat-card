import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const origin = 'http://127.0.0.1:3000'
const browser = await chromium.launch()
const failures = []

async function check(label, fn) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true })
  // Allow only the test application. X is simulated below; GA and other remote requests never leave the runner.
  await context.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.origin === origin) return route.continue()
    if (url.hostname === 'twitter.com' && url.pathname === '/intent/tweet') {
      return route.fulfill({ status: 200, contentType: 'text/plain', body: 'Isolated share destination' })
    }
    return route.abort()
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(String(error)))
  try {
    await fn(page, context)
    assert.deepEqual(errors, [], 'Unhandled browser exceptions')
    console.log('PASS:', label)
  } catch (error) {
    failures.push(label)
    console.error('FAIL:', label, error.message)
    console.error('Page errors:', errors)
    await page.screenshot({ path: '/tmp/vrchat-smoke-' + failures.length + '.png' }).catch(() => {})
  } finally {
    await context.close()
  }
}

async function open(page, lang = '') {
  await page.goto(origin + '/card/vrchat' + lang, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: lang ? 'Card Design' : 'カードデザイン', exact: true }).waitFor()
  const dismiss = page.getByRole('button', { name: lang ? 'Close' : '閉じる', exact: true })
  if (await dismiss.isVisible()) await dismiss.click()
  await page.locator('canvas.lower-canvas').waitFor()
  await page.waitForFunction(() => {
    const canvas = document.querySelector('canvas.lower-canvas')
    if (!canvas || canvas.width < 100 || canvas.height < 100) return false
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
    return data.some((v, i) => i % 4 === 3 && v > 0)
  })
  await page.evaluate(() => document.fonts.ready)
}
async function fill(page) {
  await page.getByRole('button', { name: 'プロフィール情報', exact: true }).click()
  await page.getByRole('button', { name: '自己紹介・画像', exact: true }).click()
  const boxes = page.getByRole('textbox')
  await boxes.nth(0).fill('Release Test')
  await boxes.nth(1).fill('TEST')
  await boxes.nth(2).fill('回帰テスト用です。')
  await page.waitForFunction(() => {
    const data = JSON.parse(localStorage.getItem('vrchat-card-cache') || '{}')
    return data.name === 'Release Test' && data.selfIntro === '回帰テスト用です。'
  })
}
function verifyPng(bytes) {
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  const width = bytes.readUInt32BE(16)
  const height = bytes.readUInt32BE(20)
  assert.ok(Math.abs(width - 1920) <= 2, 'PNG width=' + width)
  assert.ok(Math.abs(height - 1080) <= 8, 'PNG height=' + height)
  assert.ok(bytes.length > 10000, 'PNG unexpectedly small')
  console.log('PNG:', width, 'x', height, bytes.length, 'bytes')
}

try {
  await check('desktop editing, font and bubble', async page => {
    await open(page)
    const canvas = page.locator('canvas.lower-canvas')
    const initial = await canvas.evaluate(c => c.toDataURL())
    await fill(page)
    await page.waitForFunction(previous => document.querySelector('canvas.lower-canvas').toDataURL() !== previous, initial)
    await page.getByRole('button', { name: 'うずらフォント', exact: true }).click()
    await page.waitForFunction(() => Array.from(document.querySelectorAll('button')).some(b => b.textContent.trim() === 'うずらフォント' && b.getAttribute('aria-pressed') === 'true'))
    const toggle = page.getByRole('switch', { name: '吹き出しを表示する' })
    await toggle.click()
    assert.equal(await toggle.getAttribute('aria-checked'), 'false')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'プロフィール情報', exact: true }).click()
    await page.getByRole('button', { name: '自己紹介・画像', exact: true }).click()
    await page.waitForFunction(() => Array.from(document.querySelectorAll('input')).some(i => i.value === 'Release Test'))
    assert.equal(await page.getByRole('textbox').nth(2).inputValue(), '回帰テスト用です。')
  })

  await check('desktop PNG download', async page => {
    await open(page)
    await fill(page)
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 15000 }),
      page.getByRole('button', { name: '💾 保存', exact: true }).click(),
    ])
    assert.equal(download.suggestedFilename(), 'vrchat-introduction-card.png')
    verifyPng(await readFile(await download.path()))
  })

  await check('desktop X share handoff (no external post)', async page => {
    await open(page)
    const [popup, download] = await Promise.all([
      page.waitForEvent('popup', { timeout: 15000 }),
      page.waitForEvent('download', { timeout: 15000 }),
      page.getByRole('button', { name: 'Xでシェア', exact: true }).click(),
    ])
    await popup.waitForURL('https://twitter.com/intent/tweet?**')
    assert.ok(new URL(popup.url()).searchParams.get('text')?.includes('#VRChat'))
    verifyPng(await readFile(await download.path()))
  })

  await check('mobile preview and save', async page => {
    await page.setViewportSize({ width: 390, height: 844 })
    await open(page)
    assert.equal(await page.evaluate(() => innerWidth), 390)
    await page.locator('canvas.upper-canvas').click()
    const preview = page.locator('img[src^="data:image/png"]')
    await preview.waitFor({ state: 'visible' })
    const data = await preview.getAttribute('src')
    verifyPng(Buffer.from(data.split(',')[1], 'base64'))
    await preview.click()
    const [popup] = await Promise.all([
      page.waitForEvent('popup', { timeout: 15000 }),
      page.getByRole('button', { name: '💾 保存', exact: true }).click(),
    ])
    const image = popup.locator('img[src^="data:image/png"]')
    await image.waitFor()
    verifyPng(Buffer.from((await image.getAttribute('src')).split(',')[1], 'base64'))
  })

  await check('Japanese to English switch', async page => {
    await open(page)
    await page.getByRole('button', { name: 'EN', exact: true }).click()
    await page.getByRole('button', { name: 'Card Design', exact: true }).waitFor()
    assert.equal(new URL(page.url()).searchParams.get('lang'), 'en')
    // Reverse direction was reproduced on pre-change preview; report separately rather than masking it.
    await page.getByRole('button', { name: 'JA', exact: true }).click()
    const returned = await page.getByRole('button', { name: 'カードデザイン', exact: true }).waitFor({ timeout: 4000 }).then(() => true, () => false)
    console.log('English to Japanese:', returned ? 'PASS' : 'KNOWN BASELINE ISSUE')
  })
} finally {
  await browser.close()
}
if (failures.length) {
  console.error('Failed scenarios:', failures.join(', '))
  process.exitCode = 1
} else {
  console.log('All gated browser scenarios passed')
}
