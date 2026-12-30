// 新 UI のトップに敷き詰める見本カードの画像を書き出す。
// 開発サーバーを起動してから実行する: node scripts/generate-beta-wall.mjs [http://localhost:3000]
// 名前・絵は見本用の架空のもの。書き換えはこのスクリプトの使い捨てブラウザ内だけに留まる。
import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'

const BASE = process.argv[2] ?? 'http://localhost:3000'
const OUT = 'public/beta-wall'
const STORAGE_KEY = 'vaacard.beta.v14' // src/beta/store/store.tsx と揃える

const icon = (from, to, hair, eye) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="600" height="600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="200" height="200" fill="url(#g)"/><circle cx="36" cy="40" r="5" fill="#fff" opacity=".8"/><circle cx="170" cy="62" r="8" fill="#fff" opacity=".6"/><path d="M52 108C44 56 70 34 100 34s58 22 48 76c-2 22 8 38 8 38H44s10-16 8-40z" fill="${hair}"/><path d="M42 200c4-34 28-46 58-46s54 12 58 46z" fill="#fff"/><path d="M88 134h24v24q-12 10-24 0z" fill="#f6d9c6"/><ellipse cx="100" cy="102" rx="36" ry="40" fill="#ffe9da"/><path d="M62 100C58 62 76 44 100 44s42 16 40 56c-10-6-18-18-22-30-10 18-34 30-56 30z" fill="${hair}"/><ellipse cx="85" cy="108" rx="5.5" ry="7.5" fill="${eye}"/><ellipse cx="116" cy="108" rx="5.5" ry="7.5" fill="${eye}"/><circle cx="87" cy="105" r="2" fill="#fff"/><circle cx="118" cy="105" r="2" fill="#fff"/><ellipse cx="76" cy="122" rx="7" ry="4" fill="#ffb4b4" opacity=".6"/><ellipse cx="124" cy="122" rx="7" ry="4" fill="#ffb4b4" opacity=".6"/><path d="M93 126q7 6 14 0" stroke="#8a4b45" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`)

// [名前, アイコンの色4つ, 背景]。偶数番目は V1、奇数番目は V2 の見本カードを土台にする
const SAMPLES = [
  ['こはく', ['#ffe7b8', '#ffd0c2', '#c9793a', '#7a4a1f'], '/backgrounds/bg_1.webp'],
  ['るり', ['#c8dcff', '#e2d4ff', '#3e5aa8', '#24408f'], '/backgrounds/bg_2.webp'],
  ['もも', ['#ffd9e6', '#fff0d6', '#e0809c', '#a8395f'], '/backgrounds/bg_3.webp'],
  ['あお', ['#c6f0e4', '#cfe6ff', '#2f7d86', '#1d5a63'], '/backgrounds/bg_4.webp'],
  ['くろ', ['#d9d9ee', '#f0d9e8', '#2f2b3d', '#b0455a'], '/backgrounds/bg_5.webp'],
  ['しろ', ['#d6ecff', '#f7f7ff', '#c9ccda', '#5a6aa0'], undefined],
  ['みどり', ['#e0f6c8', '#c8efe0', '#4f7d4a', '#2f5a2c'], '/backgrounds/bg_1.webp'],
  ['すもも', ['#efd6ff', '#ffd6e0', '#8a4f9e', '#5e2f73'], '/backgrounds/bg_2.webp'],
]
const BASES = [{ cardId: 'p-me', handle: 'yuzu' }, { cardId: 'p-mio', handle: 'mio' }]

mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch()
// 表示は約 300px 幅なので、2 倍の 600px で書き出す
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 0.5 })

// 保存は変更があったときに走るので、名前を一度変えて戻す
await page.goto(`${BASE}/beta/edit/p-me`, { waitUntil: 'networkidle' })
const name = page.getByRole('textbox', { name: '名前' }).first()
await name.fill('ゆず ')
await name.fill('ゆず')
await page.waitForFunction(key => localStorage.getItem(key), STORAGE_KEY)
const initial = await page.evaluate(key => localStorage.getItem(key), STORAGE_KEY)

async function capture(handle, path) {
  await page.goto(`${BASE}/beta/p/${handle}`, { waitUntil: 'networkidle' })
  await page.addStyleTag({ content: 'nextjs-portal{display:none}' })
  await page.waitForTimeout(2000) // 背景画像と文字の自動調整を待つ
  await page.evaluate(() => [...document.querySelectorAll('.vc-root div')]
    .find(e => { const r = e.getBoundingClientRect(); return r.width > 500 && Math.abs(r.width / r.height - 900 / 506) < 0.03 })
    .setAttribute('data-wall-shot', ''))
  await page.mouse.move(0, 0)
  await page.locator('[data-wall-shot]').screenshot({ path, type: 'jpeg', quality: 82 })
  console.log(path)
}

for (const [i, [label, colors, background]] of SAMPLES.entries()) {
  const { cardId, handle } = BASES[i % BASES.length]
  await page.evaluate(([key, json, cardId, label, avatar, background]) => {
    const data = JSON.parse(json)
    const card = data.cards.find(c => c.id === cardId)
    const answer = value => ({ state: 'answered', value })
    card.values['f-name'].answer = answer(label)
    card.values['f-avatar'] = { ...card.values['f-name'], fieldId: 'f-avatar', answer: answer(avatar) }
    data.presentations.find(p => p.cardId === cardId && p.medium === 'card').background = { type: 'image', value: background }
    localStorage.setItem(key, JSON.stringify(data))
  }, [STORAGE_KEY, initial, cardId, label, icon(...colors), background])

  await capture(handle, `${OUT}/card-${i + 1}.jpg`)
}

// 作成画面に出す界隈ごとの見本（VRChat は上の card-1 を使う）。標準の組み方のカードに絵だけ足す
const COMMUNITY_SAMPLES = [
  { slug: 'trpg', cardId: 'p-rin', handle: 'rindice', colors: ['#ffe7b8', '#ffd0c2', '#8a5a3a', '#4a2f1f'] },
  { slug: 'vtuber', cardId: 'p-mio-live', handle: 'mio-live', colors: ['#f8d6e6', '#dcd6fb', '#6d6ab8', '#8a3f7a'] },
]
for (const { slug, cardId, handle, colors } of COMMUNITY_SAMPLES) {
  await page.evaluate(([key, json, cardId, avatar]) => {
    const data = JSON.parse(json)
    const card = data.cards.find(c => c.id === cardId)
    card.values['f-avatar'] = { ...card.values['f-name'], fieldId: 'f-avatar', answer: { state: 'answered', value: avatar } }
    localStorage.setItem(key, JSON.stringify(data))
  }, [STORAGE_KEY, initial, cardId, icon(...colors)])
  await capture(handle, `${OUT}/community-${slug}.jpg`)
}
await browser.close()
