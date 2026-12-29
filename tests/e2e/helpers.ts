import { expect, type Locator, type Page } from '@playwright/test'

/** カード ID は英大文字・小文字混在（`/card/new` 自体には一致させない） */
export const EDITOR_URL = /\/card\/([A-Za-z0-9_-]+)\/edit/

/** テンプレートを選んでエディタを開き、カード ID を返す */
export async function createCard(page: Page, templateName = 'Simple'): Promise<string> {
  await page.goto('/card/new')
  await page.getByText(templateName).click()
  await page.waitForURL(EDITOR_URL, { timeout: 15000 })
  return page.url().match(EDITOR_URL)![1]
}

/** エディタの「マイページに保存」を押し、保存完了モーダルが出るまで待つ */
export async function saveCard(page: Page): Promise<void> {
  await page.getByRole('button', { name: /マイページに保存/ }).click()
  const confirm = page.getByRole('button', { name: 'このまま保存する' })
  const done = page.getByRole('heading', { name: 'カードを保存しました！' })
  // 未入力項目があるときだけ確認ダイアログが挟まる
  await expect(confirm.or(done)).toBeVisible({ timeout: 15000 })
  if (await confirm.isVisible()) await confirm.click()
  await expect(done).toBeVisible({ timeout: 20000 })
}

/** エディタのフォーム見出し（`<p>`）に対応するテキスト入力 */
export function formInput(page: Page, label: string): Locator {
  return page
    .locator('aside p')
    .filter({ hasText: new RegExp(`^${label}$`) })
    .locator('..')
    .locator('input[type="text"]')
    .first()
}

/** エディタのアコーディオンを開く */
export async function openSection(page: Page, title: string): Promise<void> {
  await page.locator('aside').getByRole('button', { name: title, exact: true }).click()
}
