import { expect, test, type Page } from '@playwright/test'
import fs from 'node:fs'

const errors: string[] = []

test.beforeEach(async ({ page }) => {
  errors.length = 0
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text())
  })
})

test.afterEach(() => {
  expect(errors).toEqual([])
})

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, `横スクロール: ${page.url()}`).toBeLessThanOrEqual(1)
}

async function createProfile(page: Page, name: string, handle: string, communities: string[]) {
  await page.goto('/beta/create')
  await page.getByLabel('名前', { exact: true }).fill(name)
  await page.getByLabel(/プロフィールのURL/).fill(handle)
  await page.getByRole('button', { name: '次へ' }).click()
  for (const c of communities) await page.getByRole('button', { name: new RegExp(c) }).click()
  await page.getByRole('button', { name: /入力をはじめる/ }).click()
  await expect(page).toHaveURL(/\/beta\/edit\//)
}

const field = (page: Page, key: string) => page.locator(`[data-field="${key}"]`)

test('作成 → 推奨項目の入力 → 公開 → 共有ページ → 検索', async ({ page }) => {
  await createProfile(page, 'テスト太郎', 'e2e-taro', ['VRChat'])

  // 界隈の推奨項目が出る。他の界隈の項目は出ない
  await expect(field(page, 'vrchat.mic_on_rate')).toBeVisible()
  await expect(field(page, 'trpg.systems')).toHaveCount(0)

  // 狭い画面ではプレビューに切り替えて確認する
  const toggle = page.getByRole('button', { name: 'プレビュー' })
  if (await toggle.isVisible()) {
    await toggle.click()
    await expect(page.getByRole('complementary', { name: 'プレビュー' }).getByText('テスト太郎').first()).toBeVisible()
    await page.getByRole('button', { name: '編集に戻る' }).click()
  }

  await field(page, 'vrchat.mic_on_rate').getByRole('slider').fill('90')
  await field(page, 'common.languages').getByRole('button', { name: '日本語' }).click()
  await field(page, 'common.age_group').getByRole('button', { name: '20代' }).click()

  // 下書きは検索に出ない
  await page.goto('/beta/search')
  await page.getByLabel('キーワード').fill('テスト太郎')
  await expect(page.getByRole('status')).toHaveText('0件')

  await page.goto('/beta/me')
  await page.getByRole('article', { name: 'VRChat用' }).filter({ hasText: 'e2e-taro' }).getByRole('link', { name: '公開設定' }).click()
  await expect(page.getByLabel('年代を公開')).not.toBeChecked()
  await page.getByRole('button', { name: 'この内容で公開する' }).click()
  await expect(page.getByText('公開中').first()).toBeVisible()
  await expectNoHorizontalScroll(page)

  await page.goto('/beta/p/e2e-taro')
  await expect(page.getByRole('heading', { name: 'テスト太郎' })).toBeVisible()
  await expect(page.getByText('90%').first()).toBeVisible()
  await expect(page.getByText('20代')).toHaveCount(0)
  await expectNoHorizontalScroll(page)

  await page.goto('/beta/communities/vrchat')
  await page.getByRole('button', { name: /条件でしぼる/ }).click()
  await page.getByRole('slider').fill('85')
  await expect(page.getByRole('link', { name: /テスト太郎/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /ゆず/ })).toHaveCount(0)
})

test('界隈を外しても値は残り、非公開設定は回答を消しても保たれる', async ({ page }) => {
  await createProfile(page, 'はなこ', 'e2e-hana', ['TRPG'])
  await field(page, 'trpg.systems').getByRole('button', { name: 'ソード・ワールド' }).click()
  await page.getByRole('button', { name: /TRPG/ }).first().click()
  await expect(page.getByRole('heading', { name: 'ほかの入力済み項目' })).toBeVisible()

  const headline = field(page, 'common.headline').getByRole('textbox')
  await headline.fill('ひみつ')
  await page.getByRole('tab', { name: /公開/ }).click()
  await page.getByLabel('ひとことを公開').uncheck()
  await page.getByRole('tab', { name: /内容/ }).click()
  await headline.fill('')
  await headline.fill('書き直し')
  await page.getByRole('tab', { name: /公開/ }).click()
  await expect(page.getByLabel('ひとことを公開')).not.toBeChecked()
})

test('見せ方を変えても値は変わらず、画像カードを保存できる', async ({ page }) => {
  await page.goto('/beta/edit/p-me?tab=design')
  await page.getByRole('button', { name: /ナイト/ }).click()
  await page.getByRole('button', { name: 'おまかせ' }).click()

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '画像をダウンロード' }).click()
  const file = await (await download).path()
  expect(fs.statSync(file).size).toBeGreaterThan(10_000)
  await expectNoHorizontalScroll(page)

  // 収まらないときは切り捨てずに警告する
  const hidden = page.locator('[data-block] input[type="checkbox"]:not(:checked)')
  while (await hidden.count()) await hidden.first().check()
  await expect(page.getByRole('alert').filter({ hasText: '入りきりません' })).toBeVisible()
  await expect(page.getByRole('button', { name: '画像をダウンロード' })).toBeDisabled()

  await page.goto('/beta/edit/p-me')
  await expect(field(page, 'vrchat.mic_on_rate').getByRole('slider')).toHaveValue('80')
})

test('テンプレートの適用・保存・削除と、プロフィールの複製', async ({ page }) => {
  await page.goto('/beta/templates?profile=p-me')
  await page.getByRole('article', { name: 'VRChat V2' }).getByRole('button', { name: 'このデザインを使う' }).click()
  await expect(page).toHaveURL(/tab=design/)
  await page.getByRole('button', { name: 'このデザインをテンプレートとして保存' }).click()
  await page.getByLabel('テンプレート名').fill('じぶん風')
  await page.getByRole('button', { name: '保存', exact: true }).click()

  await page.goto('/beta/templates')
  await page.getByRole('button', { name: '自分のテンプレート' }).click()
  await page.getByRole('article', { name: 'じぶん風' }).getByRole('button', { name: '管理' }).click()
  await page.getByRole('button', { name: '削除' }).click()
  await expect(page.getByRole('article', { name: 'じぶん風' })).toHaveCount(0)

  await page.goto('/beta/me')
  await page.getByRole('article', { name: 'VRChat用' }).getByRole('button', { name: '複製' }).click()
  await expect(page.getByLabel(/管理名/)).toHaveValue('VRChat用 のコピー')
  await expect(page.getByText('下書き').first()).toBeVisible()
})

test('運営: 項目と界隈を足すと専用テンプレートなしで使える', async ({ page }) => {
  await page.goto('/beta/admin')
  await page.getByRole('button', { name: '項目を追加' }).click()
  await page.getByLabel('ラベル', { exact: true }).fill('推しキャラ')
  await page.getByLabel(/識別キー/).fill('cosplay.favorite')
  await page.getByRole('button', { name: '保存' }).click()
  await expect(page.getByRole('cell', { name: /推しキャラ/ })).toBeVisible()

  await page.getByRole('link', { name: '界隈と推奨項目' }).click()
  await page.getByLabel('界隈の名前').fill('コスプレ')
  await page.getByLabel('界隈のURL').fill('cosplay')
  await page.getByRole('button', { name: '追加', exact: true }).click()
  await page.getByLabel('項目を追加').selectOption({ label: '推しキャラ（cosplay.favorite）' })
  await expectNoHorizontalScroll(page)

  await createProfile(page, 'こす', 'e2e-cos', ['コスプレ'])
  await expect(field(page, 'cosplay.favorite')).toBeVisible()
})

test('主要画面が横にはみ出さない', async ({ page }) => {
  for (const path of ['/beta', '/beta/create', '/beta/edit/p-me', '/beta/p/mio', '/beta/me', '/beta/communities', '/beta/communities/trpg', '/beta/search', '/beta/templates', '/beta/admin']) {
    await page.goto(path)
    await expect(page.locator('.vc-root h1, .vc-root h2').first()).toBeVisible()
    await expectNoHorizontalScroll(page)
  }
})

test('公開ページは背景を画面全体に敷き、カードの項目をコピー・クリックできる', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/beta/p/yuzu')
  await expect(page.locator('.vc-stage')).toHaveAttribute('style', /background/)
  // 登場アニメの途中はクリック位置が動くので、終わるまで待つ
  await expect(page.locator('.vc-stage .opacity-0, .vc-stage .card-enter')).toHaveCount(0)
  await page.getByText('yuzu.vr', { exact: true }).click({ force: true })
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('yuzu.vr')
  await expect(page.locator('.vc-stage-toast')).toHaveAttribute('data-show', 'true')
  await expect(page.locator('.vc-stage a[href="https://x.com/yuzu_vrc"]')).toHaveCount(1)
})

test('公開ページはカードとプロフィールを切り替えられ、URL に残る', async ({ page }) => {
  await page.goto('/beta/p/yuzu')
  await page.getByRole('button', { name: 'プロフィール' }).click()
  await expect(page).toHaveURL(/view=profile/)
  await expect(page.locator('.vc-web')).toContainText('好きなもの')
  // カードの部品を使う: 曜日と時刻は1つの帯にまとまる
  await expect(page.locator('.vc-web')).toContainText('22:00 – 01:00')
  await expect(page.locator('.vc-web a[href="https://x.com/yuzu_vrc"]')).toHaveCount(1)
  await page.reload()
  await expect(page.locator('.vc-web')).toBeVisible()
  await page.getByRole('button', { name: 'カード', exact: true }).click()
  await expect(page).not.toHaveURL(/view=/)
})
