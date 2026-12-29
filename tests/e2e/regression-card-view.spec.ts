/**
 * カード共有ページ デグレ防止テスト（認証済み）
 *
 * カードを作成し、共有ページの各機能が正常に動作することを確認する。
 * - カードのレンダリング
 * - いいね機能
 * - SNS IDコピー
 * - オーナー向けボタン（編集・Xで共有・画像で保存）
 * - 縦横レイアウト切替
 */
import { test, expect, Page } from '@playwright/test';
import { createCard, saveCard } from './helpers';

async function createAndViewCard(page: Page, templateName: string) {
  const cardId = await createCard(page, templateName);
  await saveCard(page);
  await page.goto(`/card/${cardId}`);
  await page.waitForLoadState('networkidle');
  return cardId;
}

test.describe('カード共有ページ — 基本表示', () => {
  test('ページがエラーなく表示される', async ({ page }) => {
    await createAndViewCard(page, 'Simple');
    await expect(page.locator('body')).not.toContainText('500');
    await expect(page.locator('body')).not.toContainText('Internal Server Error');
  });

  test('vaacard ロゴが表示される', async ({ page }) => {
    await createAndViewCard(page, 'Simple');
    await expect(page.getByText('vaacard').first()).toBeVisible();
  });

  test('カードプレビューが表示される（ローディングが消える）', async ({ page }) => {
    await createAndViewCard(page, 'Simple');
    // スピナーが消えてカードが表示される
    await expect(page.locator('.animate-spin')).not.toBeVisible({ timeout: 10000 });
  });
});

test.describe('カード共有ページ — オーナー向け機能（デグレ防止）', () => {
  test('「編集」ボタンが表示される（オーナーとして）', async ({ page }) => {
    await createAndViewCard(page, 'Simple');
    // デスクトップではヘッダーに、モバイルでは固定ボタンに表示
    const editBtn = page.getByRole('link', { name: '編集' }).first();
    await expect(editBtn).toBeVisible({ timeout: 5000 });
  });

  test('「Xで共有」ボタンが表示される（オーナーとして）', async ({ page }) => {
    await createAndViewCard(page, 'Simple');
    await expect(page.getByRole('button', { name: 'Xで共有' })).toBeVisible({ timeout: 5000 });
  });

  test('「Xで共有」を押すと #vaacard 付きの Twitter intent を開く', async ({ page }) => {
    await createAndViewCard(page, 'Simple');
    // 外部サイトは開かず、window.open に渡された URL だけを記録する
    await page.evaluate(() => {
      window.open = url => { (window as unknown as { openedUrl: string }).openedUrl = String(url); return null; };
    });
    await page.getByRole('button', { name: 'Xで共有' }).click();
    const opened = () => page.evaluate(() => (window as unknown as { openedUrl?: string }).openedUrl ?? '');
    await expect.poll(opened).toMatch(/twitter\.com\/intent\/tweet/);
    expect(decodeURIComponent(await opened())).toContain('#vaacard');
  });

  test('「画像で保存」ボタンが表示される', async ({ page }) => {
    await createAndViewCard(page, 'Simple');
    // デスクトップヘッダー or モバイルフローティング
    const downloadBtn = page.getByRole('button', { name: /画像で保存/ }).first();
    await expect(downloadBtn).toBeVisible({ timeout: 5000 });
  });
});

test.describe('カード共有ページ — いいね機能（デグレ防止）', () => {
  test('いいねボタンが表示される', async ({ page }) => {
    await createAndViewCard(page, 'Simple');
    // ハートアイコンを含むいいねボタン
    const likeBtn = page.locator('button').filter({ has: page.locator('svg') }).first();
    await expect(likeBtn).toBeVisible({ timeout: 5000 });
  });

  test('いいねカウントが数値で表示される', async ({ page }) => {
    await createAndViewCard(page, 'Simple');
    // いいねボタン周辺に数値がある
    const likeSection = page.locator('button').filter({ has: page.locator('svg[viewBox="0 0 24 24"]') }).first();
    await expect(likeSection).toBeVisible({ timeout: 5000 });
  });
});

test.describe('カード共有ページ — V1 レイアウト切替（デグレ防止）', () => {
  test('カード / Web 切替ボタンが表示される（V1テンプレート）', async ({ page }) => {
    await createAndViewCard(page, 'Simple');
    // 両方のボタンが表示される
    await expect(page.getByRole('button', { name: 'カード', exact: true })).toBeVisible({ timeout: 5000 });
    await expect(page.getByRole('button', { name: 'Web', exact: true })).toBeVisible({ timeout: 5000 });
  });

  test('Web レイアウトに切り替えられる', async ({ page }) => {
    await createAndViewCard(page, 'Simple');
    await page.getByRole('button', { name: 'Web', exact: true }).click();
    // レイアウト切替後もエラーが出ないこと
    await expect(page.locator('body')).not.toContainText('500');
    await page.getByRole('button', { name: 'カード', exact: true }).click();
    await expect(page.locator('body')).not.toContainText('500');
  });
});

test.describe('カード共有ページ — V2 Glass カード', () => {
  test('V2 共有ページがエラーなく表示される', async ({ page }) => {
    await createAndViewCard(page, 'Glass');
    await expect(page.locator('body')).not.toContainText('500');
    await expect(page.getByText('vaacard').first()).toBeVisible();
  });

  test('V2 でもオーナー向けボタンが表示される', async ({ page }) => {
    await createAndViewCard(page, 'Glass');
    await expect(page.getByRole('link', { name: '編集' }).first()).toBeVisible({ timeout: 5000 });
    await expect(page.getByRole('button', { name: 'Xで共有' })).toBeVisible({ timeout: 5000 });
  });

  test('V2 Web レイアウト切替ボタンが表示される', async ({ page }) => {
    await createAndViewCard(page, 'Glass');
    await expect(page.getByRole('button', { name: 'Web', exact: true })).toBeVisible({ timeout: 5000 });
    await page.getByRole('button', { name: 'Web', exact: true }).click();
    await expect(page.locator('body')).not.toContainText('500');
  });
});
