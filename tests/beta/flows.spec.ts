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

/** 作って名前を入れ、自動で付いた URL の文字列を返す */
async function createCard(page: Page, name: string, community: string) {
  await page.goto('/beta/create')
  await page.locator('.vc-pick').filter({ hasText: community }).click()
  await expect(page).toHaveURL(/\/beta\/edit\//)
  await page.getByLabel('名前', { exact: true }).fill(name)
  await page.getByRole('button', { name: '公開', exact: true }).click()
  const href = await page.getByRole('link', { name: '公開前に確認' }).getAttribute('href')
  await page.getByRole('button', { name: '閉じる' }).click()
  return href!.replace('/beta/p/', '')
}

const field = (page: Page, key: string) => page.locator(`[data-field="${key}"]`)

test('作成 → 推奨項目の入力 → 公開 → 共有ページ → 検索', async ({ page }) => {
  const handle = await createCard(page, 'テスト太郎', 'VRChat')

  // 界隈の推奨項目が出る。他の界隈の項目は出ない
  await expect(field(page, 'vrchat.mic_on_rate')).toBeVisible()
  await expect(field(page, 'trpg.systems')).toHaveCount(0)

  // カードは入力中もいつも見えている
  await page.locator('[data-field="vrchat.mic_on_rate"]').scrollIntoViewIfNeeded()
  const preview = page.getByRole('complementary', { name: 'プレビュー' })
  await expect(preview).toBeInViewport()
  await expect(preview.getByText('テスト太郎').first()).toBeVisible()

  await field(page, 'vrchat.mic_on_rate').getByRole('slider').fill('90')
  await field(page, 'common.languages').getByRole('button', { name: '日本語' }).click()
  await field(page, 'vrchat.gender').getByRole('button', { name: '女性' }).click()

  // 下書きは検索に出ない
  await page.goto('/beta/search')
  await page.getByLabel('キーワード').fill('テスト太郎')
  await expect(page.getByRole('status')).toHaveText('0件')

  await page.goto('/beta/me')
  await page.getByRole('article', { name: 'VRChat用' }).filter({ hasText: 'テスト太郎' }).getByRole('button', { name: '公開の範囲・共有' }).click()
  await page.getByRole('radio', { name: 'みんなに公開' }).check()
  await page.getByRole('button', { name: '閉じる' }).click()
  await expect(page.getByRole('article', { name: 'VRChat用' }).filter({ hasText: 'テスト太郎' })).toContainText('みんなに公開')
  await expectNoHorizontalScroll(page)

  await page.goto(`/beta/p/${handle}`)
  await expect(page.getByRole('heading', { name: 'テスト太郎' })).toBeVisible()
  await expect(page.getByText('90%').first()).toBeVisible()
  // 入力した項目はすべて出る
  await expect(page.getByText('女性').first()).toBeVisible()
  await expectNoHorizontalScroll(page)

  await page.goto('/beta/communities/vrchat')
  const narrow = (page.viewportSize()?.width ?? 0) < 900
  if (narrow) await page.getByRole('button', { name: /^絞り込み/ }).click()
  await page.getByRole('button', { name: 'マイクON率' }).click()
  await page.getByRole('slider').fill('85')
  if (narrow) await page.getByRole('button', { name: /件を見る/ }).click()
  await expect(page.getByRole('link', { name: /テスト太郎/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /ゆず/ })).toHaveCount(0)
})

test('さがすは、すべて › 界隈 › テンプレートと掘り下げると、絞り込める項目が変わる', async ({ page }) => {
  await page.goto('/beta/search')
  const narrow = (page.viewportSize()?.width ?? 0) < 900
  const path = page.getByRole('navigation', { name: 'さがす範囲' })
  // 狭い画面では、条件は「絞り込み」を押して開く画面にある
  const openFacets = async () => { if (narrow) await page.getByRole('button', { name: /^絞り込み/ }).click() }
  const closeFacets = async () => { if (narrow) await page.getByRole('button', { name: /件を見る/ }).click() }
  const trust = page.getByRole('button', { name: 'Trust Rank' })
  await expect(page.getByRole('button', { name: /^絞り込み/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: '使う言語' })).toHaveCount(0)

  await page.getByRole('group', { name: '界隈を選ぶ' }).getByRole('button', { name: /VRChat/ }).click()
  await openFacets()
  await expect(page.getByRole('button', { name: '活動時間' })).toBeVisible()
  await expect(trust).toHaveCount(0)
  await closeFacets()

  await page.getByRole('group', { name: 'テンプレートを選ぶ' }).getByRole('button', { name: /VRChat V2/ }).click()
  await expect(path).toContainText('VRChat V2')
  await openFacets()
  await expect(page.getByText('VRChat V2 にない項目: 活動時間').filter({ visible: true })).toBeVisible()
  await page.getByRole('group', { name: 'VRChat V2 で増える項目' }).getByRole('button', { name: 'Trust Rank' }).click()
  await page.getByRole('button', { name: 'Trusted User' }).click()
  await closeFacets()
  await expect(page.getByRole('status')).toHaveText('1件')
  await expectNoHorizontalScroll(page)
  await expect(page.getByRole('button', { name: 'Trust Rank の条件を外す' })).toBeVisible()

  // 上の段に戻ると、その段にない条件は効かなくなる
  await path.getByRole('button', { name: 'VRChat' }).click()
  await expect(page.getByRole('button', { name: 'Trust Rank の条件を外す' })).toHaveCount(0)
  await path.getByRole('button', { name: 'すべて' }).click()
  await expect(page.getByRole('button', { name: /^絞り込み/ })).toHaveCount(0)
})

test('プロフィールページには載せたカードだけが並び、載せないカードからはたどれない', async ({ page }) => {
  const handle = await createCard(page, 'ひみつの名前', 'TRPG')
  await page.getByRole('button', { name: '公開', exact: true }).click()
  await page.getByRole('radio', { name: 'URL を知っている人だけ' }).check()

  await page.goto('/beta/u/yuzu')
  // 本人には全カードが見える
  await expect(page.getByRole('article', { name: 'TRPG用' }).first()).toBeVisible()
  await page.getByRole('tab', { name: /プレビュー/ }).click()
  await expect(page.getByRole('link', { name: 'ゆずのカード', exact: true })).toHaveCount(1)
  await expect(page.getByRole('link', { name: /ひみつの名前/ })).toHaveCount(0)

  await page.goto(`/beta/p/${handle}`)
  await expect(page.locator('a[href^="/beta/u/"]')).toHaveCount(0)
  await page.goto('/beta/search')
  await page.getByLabel('キーワード').fill('ひみつの名前')
  await expect(page.getByRole('status')).toHaveText('0件')

  await page.goto('/beta/p/yuzu')
  await page.getByRole('link', { name: 'ゆずのカード一覧' }).click()
  await expect(page).toHaveURL(/\/beta\/u\/yuzu$/)
})

test('テンプレートと背景を変えても値は変わらず、画像カードを保存できる', async ({ page }) => {
  await page.goto('/beta/edit/p-me')
  await page.locator('#bg-image-upload').setInputFiles('public/backgrounds/bg_2.webp')
  // 色・書体・並べ替えは利用者に出さない
  await expect(page.getByLabel('アクセント色')).toHaveCount(0)

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '画像で保存' }).click()
  const file = await (await download).path()
  expect(fs.statSync(file).size).toBeGreaterThan(10_000)
  await expectNoHorizontalScroll(page)

  await page.goto('/beta/edit/p-me')
  await expect(field(page, 'vrchat.mic_on_rate').getByRole('slider')).toHaveValue('80')
})

test('同じ界隈で元のカードを選ぶと、界隈の項目まで写る', async ({ page }) => {
  await page.goto('/beta/create')
  await page.getByLabel(/元にするカード/).selectOption('p-me')
  await page.locator('.vc-pick').filter({ hasText: 'VRChat' }).click()
  await expect(page.getByLabel(/カードの名前/)).toHaveValue('VRChat用 2')
  await expect(page.getByText('非公開').first()).toBeVisible()
  await expect(field(page, 'vrchat.mic_on_rate').getByRole('slider')).toHaveValue('80')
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

  await createCard(page, 'こす', 'コスプレ')
  await expect(field(page, 'cosplay.favorite')).toBeVisible()
})

test('主要画面が横にはみ出さない', async ({ page }) => {
  for (const path of ['/beta', '/beta/create', '/beta/edit/p-me', '/beta/p/mio', '/beta/p/mio?view=web', '/beta/u/yuzu', '/beta/me', '/beta/communities', '/beta/communities/trpg', '/beta/search', '/beta/admin']) {
    await page.goto(path)
    await expect(page.locator('.vc-root h1, .vc-root h2').first()).toBeVisible()
    await expectNoHorizontalScroll(page)
  }
})

test('公開ページは背景を画面全体に敷き、カードの項目をコピー・クリックできる', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/beta/p/yuzu')
  await expect(page.locator('.vc-stage-bg')).toHaveCSS('position', 'fixed')
  // 登場アニメの途中はクリック位置が動くので、終わるまで待つ
  await expect(page.locator('.vc-stage .opacity-0, .vc-stage .card-enter')).toHaveCount(0)
  await page.getByText('yuzu.vr', { exact: true }).first().click({ force: true })
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('yuzu.vr')
  await expect(page.locator('.vc-stage-toast')).toHaveAttribute('data-show', 'true')
  await expect(page.locator('.vc-stage a[href="https://x.com/yuzu_vrc"]')).toHaveCount(2) // カード内と、下の SNS
})

test('公開ページはカードと Web を切り替えられ、URL に残る', async ({ page }) => {
  await page.goto('/beta/p/yuzu')
  await page.getByRole('button', { name: 'Web表示', exact: true }).click()
  await expect(page).toHaveURL(/view=web/)
  // 章は入力画面と同じ名前
  await expect(page.locator('.vw h2')).toHaveText(['基本', 'VRChat'])
  // テンプレート（V1）に無い項目は出ない
  await expect(page.locator('.vw')).toContainText('使う言語')
  await expect(page.locator('.vw')).not.toContainText('好きなもの')
  await expect(page.locator('.vw a[href="https://x.com/yuzu_vrc"]')).toHaveCount(1)
  await page.reload()
  await expect(page.locator('.vw')).toBeVisible()
  await page.getByRole('button', { name: 'カード表示', exact: true }).click()
  await expect(page).not.toHaveURL(/view=/)
})

test('入力画面でテンプレートを選ぶと聞かれる項目が変わり、入力は残る', async ({ page }) => {
  await page.goto('/beta/edit/p-me')
  await expect(field(page, 'vrchat.trust_rank')).toHaveCount(0)
  await page.getByRole('button', { name: 'VRChat V2' }).click()
  await field(page, 'vrchat.trust_rank').getByRole('button', { name: 'Trusted User' }).click()
  await page.getByRole('button', { name: 'VRChat V1' }).click()
  await expect(page.getByText('このテンプレートに無いので公開されません')).toContainText('Trust Rank')
  await page.goto('/beta/p/yuzu?view=web')
  await expect(page.locator('.vw')).toBeVisible()
  await expect(page.locator('.vw')).not.toContainText('Trusted User')
})

test('同じ界隈で何枚でも作れ、共通の項目は引き継げる', async ({ page }) => {
  await page.goto('/beta/create')
  await page.getByLabel(/元にするカード/).selectOption('p-me')
  await page.locator('.vc-pick').filter({ hasText: 'VRChat' }).click()
  await expect(page.getByLabel('名前', { exact: true })).toHaveValue('ゆず')
  await expect(page.getByLabel(/カードの名前/)).toHaveValue('VRChat用 2')

  await page.goto('/beta/create')
  await page.locator('.vc-pick').filter({ hasText: 'VRChat' }).click()
  await expect(page.getByLabel(/カードの名前/)).toHaveValue('VRChat用 3')
  await expect(page.getByLabel('名前', { exact: true })).toHaveValue('')
})

test('入力画面から直接、公開と共有ができる', async ({ page }) => {
  const handle = await createCard(page, 'すぐ公開', 'VRChat')
  await page.getByRole('button', { name: '公開', exact: true }).click()
  await page.getByRole('radio', { name: 'URL を知っている人だけ' }).check()
  await expect(page.getByRole('dialog', { name: '公開の範囲' }).getByRole('link', { name: 'ページを見る' })).toHaveAttribute('href', `/beta/p/${handle}`)
  await expectNoHorizontalScroll(page)
})

test('入力画面で Web 表示を確認できる', async ({ page }) => {
  await page.goto('/beta/edit/p-me')
  const preview = page.getByRole('complementary', { name: 'プレビュー' })
  await preview.getByRole('tab', { name: /Web/ }).click()
  await expect(preview.locator('.vw')).toBeVisible()
  await expectNoHorizontalScroll(page)

  // Web を見ている間も画像は保存できる
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '画像で保存' }).click()
  expect(fs.statSync(await (await download).path()).size).toBeGreaterThan(10_000)

  await preview.getByRole('tab', { name: /カード/ }).click()
  await expect(preview.locator('.vw')).toHaveCount(0)
})

test('トップは運営の見本を敷き詰め、利用者のカードを並べない', async ({ page }) => {
  await page.goto('/beta')
  await expect(page.getByRole('heading', { level: 1, name: 'vaacard' })).toBeVisible()
  await expect(page.locator('.vc-wall a[href^="/beta/p/"]')).toHaveCount(0)
  await expect(page.getByRole('link', { name: /VRChat自己紹介カードメーカー/ })).toHaveAttribute('href', '/card/vrchat')
  await expect.poll(() => page.locator('.vc-wall img').evaluateAll(imgs => imgs.every(i => (i as HTMLImageElement).naturalWidth > 0))).toBe(true)
  await page.getByRole('link', { name: 'カードを作る' }).click()
  await expect(page).toHaveURL(/\/beta\/create/)
})

test('作成は界隈を選ぶだけ。名前がないと公開できない', async ({ page }) => {
  await page.goto('/beta/create')
  await page.locator('.vc-pick').filter({ hasText: 'TRPG' }).click()
  await expect(page).toHaveURL(/\/beta\/edit\//)
  await page.getByRole('button', { name: '公開', exact: true }).click()
  await expect(page.getByRole('radio', { name: 'みんなに公開' })).toBeDisabled()
})

test('アイコンの画像を設定すると、プレビューにも出る', async ({ page }) => {
  await page.goto('/beta/u/yuzu')
  await page.getByRole('button', { name: 'プロフィールを編集' }).click()
  await page.getByLabel('アイコン画像を選ぶ').setInputFiles('public/backgrounds/bg_2.webp')
  await expect(page.locator('img.vc-profile-avatar')).toBeVisible()
  await page.getByRole('tab', { name: /プレビュー/ }).click()
  await expect(page.locator('img.vc-profile-avatar')).toBeVisible()
})

test('自分のページの URL の名前を変えられる', async ({ page }) => {
  await page.goto('/beta/u/yuzu')
  await expect(page.getByRole('button', { name: 'URLを共有' })).toBeVisible()
  await page.getByRole('button', { name: 'プロフィールを編集' }).click()
  await page.getByLabel('ページの URL').fill('a')
  await expect(page.getByRole('button', { name: 'URL を変更' })).toBeDisabled()
  await page.getByLabel('ページの URL').fill('yuzu-photo')
  await page.getByRole('button', { name: 'URL を変更' }).click()
  await expect(page).toHaveURL(/\/beta\/u\/yuzu-photo$/)
  await expect(page.getByRole('heading', { name: 'ゆず', level: 1 })).toBeVisible()
})
