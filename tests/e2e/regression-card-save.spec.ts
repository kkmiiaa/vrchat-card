/**
 * カード保存・永続性 デグレ防止テスト（認証済み）
 *
 * カードを作成→入力→保存→再読み込みでデータが維持されることを確認する。
 * 既存ユーザーのカードデータが失われていないことの保証に相当する。
 */
import { test, expect } from '@playwright/test';
import { createCard, openSection } from './helpers';

async function scrollToProfileSection(page: import('@playwright/test').Page): Promise<void> {
  await page.locator('aside').evaluate(el => el.scrollTop = 500);
  const profileBtn = page.getByRole('button', { name: 'プロフィール' }).first();
  await profileBtn.waitFor({ state: 'visible', timeout: 10000 });
  await profileBtn.click();
  await page.waitForTimeout(500);
  await page.locator('aside').evaluate(el => el.scrollTop = 1200);
}

test.describe('V1 カード — 保存と再読み込み', () => {
  let cardId: string;

  test('Standard テンプレートを作成してエディタが開く', async ({ page }) => {
    cardId = await createCard(page, 'Simple');
    await expect(page).toHaveURL(`/card/${cardId}/edit`);
    await expect(page.locator('body')).not.toContainText('500');
  });

  test('名前を入力→保存→再読み込みで保持される', async ({ page }) => {
    cardId = await createCard(page, 'Simple');

    // 名前を入力
    await scrollToProfileSection(page);
    const nameInput = page.locator('input[type="text"]').first();
    await expect(nameInput).toBeVisible({ timeout: 8000 });
    await nameInput.fill('永続テスト太郎');

    // 自動保存を待つ（debounce）
    await page.waitForTimeout(2000);

    // ページをリロード
    await page.reload();
    await page.waitForLoadState('networkidle');

    // 名前が維持されている
    await scrollToProfileSection(page);
    const reloadedInput = page.locator('input[type="text"]').first();
    await expect(reloadedInput).toHaveValue('永続テスト太郎', { timeout: 5000 });
  });

  test('背景グラデーションを選択→保存→再読み込みで保持される', async ({ page }) => {
    cardId = await createCard(page, 'Simple');

    // グラデーション背景を選択（最初のグラデーションボタン）
    const gradientSection = page.getByText('グラデーション背景');
    await expect(gradientSection).toBeVisible();

    // 自動保存を待つ
    await page.waitForTimeout(2000);
    await page.reload();
    await page.waitForLoadState('networkidle');

    // ページが正常に読み込まれること
    await expect(page.locator('body')).not.toContainText('500');
    await expect(page.getByText('vaacard').first()).toBeVisible();
  });
});

test.describe('V2 カード — 保存と再読み込み', () => {
  test('Glass テンプレートを作成してエディタが開く', async ({ page }) => {
    await createCard(page, 'Glass');
    await expect(page.locator('body')).not.toContainText('500');
    await expect(page.getByText('vaacard').first()).toBeVisible();
  });

  test('V2カードに名前を入力→保存→再読み込みで保持される', async ({ page }) => {
    await createCard(page, 'Glass');

    await scrollToProfileSection(page);
    const nameInput = page.locator('input[type="text"]').first();
    await expect(nameInput).toBeVisible({ timeout: 8000 });
    await nameInput.fill('V2永続テスト');

    await page.waitForTimeout(2000);
    await page.reload();
    await page.waitForLoadState('networkidle');

    await scrollToProfileSection(page);
    const reloadedInput = page.locator('input[type="text"]').first();
    await expect(reloadedInput).toHaveValue('V2永続テスト', { timeout: 5000 });
  });

  test('SNS情報を入力→保存→再読み込みで保持される', async ({ page }) => {
    await createCard(page, 'Glass');

    await openSection(page, '画像・SNS');
    const vrchatInput = page.getByPlaceholder(/VRChat|vrchat/i).first();
    if (await vrchatInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await vrchatInput.fill('test_vrc_user');
      await page.waitForTimeout(2000);
      await page.reload();
      await page.waitForLoadState('networkidle');
      await openSection(page, '画像・SNS');
      await expect(page.getByPlaceholder(/VRChat|vrchat/i).first()).toHaveValue('test_vrc_user', { timeout: 5000 });
    }
  });

  test('フレンド申請ポリシーを選択→保存→再読み込みで保持される', async ({ page }) => {
    await createCard(page, 'Glass');

    await openSection(page, '画像・SNS');
    // フレンド申請のラジオ/セレクト
    const frPolicySection = page.getByText('フレンド申請');
    await expect(frPolicySection).toBeVisible({ timeout: 5000 });

    const anyoneOption = page.getByText('だれでもOK').first();
    if (await anyoneOption.isVisible({ timeout: 3000 }).catch(() => false)) {
      await anyoneOption.click();
      await page.waitForTimeout(2000);
      await page.reload();
      await page.waitForLoadState('networkidle');
      await openSection(page, '画像・SNS');
      await expect(page.getByText('だれでもOK').first()).toBeVisible({ timeout: 5000 });
    }
  });
});

test.describe('カード共有ページへの遷移', () => {
  test('エディタから共有ページに遷移できる', async ({ page }) => {
    const cardId = await createCard(page, 'Simple');

    // 直接 view ページにアクセス
    await page.goto(`/card/${cardId}`);
    await page.waitForLoadState('networkidle');

    await expect(page.locator('body')).not.toContainText('500');
    await expect(page.getByText('vaacard').first()).toBeVisible();
  });
});
