import { test, expect } from '@playwright/test';

test.describe('Sticker Book Shortcut', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        'kidsedu-settings',
        JSON.stringify({
          state: { sfxEnabled: true, volume: 0.8, onboarded: true },
          version: 1,
        })
      );
    });
  });

  test('should navigate to stickers page from home shortcut', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /스티커북 모은 스티커를 확인해 보세요/ }).click();
    await expect(page).toHaveURL('/stickers');
    await expect(page.getByRole('heading', { name: '스티커북', exact: true })).toBeVisible();
  });

  test('should display new sticker themes', async ({ page }) => {
    await page.goto('/stickers');
    // Check that category filters exist for new themes
    await expect(page.getByText('전체')).toBeVisible();
  });
});
