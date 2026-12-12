import { test, expect } from '@playwright/test';

test.describe('New Games Flow', () => {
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

  const redirects = [
    ['puzzle', '/games'], ['connect-dots', '/games'], ['odd-one-out', '/games'], ['number-rain', '/games'],
    ['shadow', '/games/vehicle-missions'], ['word-builder', '/games/picture-words'], ['missing-char', '/games/sorting'],
  ];
  for (const [slug, target] of redirects) {
    test(`legacy ${slug} links open ${target}`, async ({ page }) => {
      await page.goto('/games/' + slug);
      await expect(page).toHaveURL(target);
    });
  }

  test('the catalogue hides retired games and groups advanced math separately', async ({ page }) => {
    await page.goto('/games');
    const retired = ['퍼즐 맞추기', '점 잇기', '그림자 맞추기', '짝이 아닌 것 찾기', '숫자 비', '단어 만들기', '빠진 글자 찾기'];
    for (const name of retired) await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /몸으로 달리는 실험실/ })).toHaveCount(0);
    const advanced = ['10개씩 묶기', '큰 수 찾기', '시계 보기'];
    for (const name of advanced) await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: '심화 놀이', exact: true }).click();
    for (const name of advanced) await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
  });

  test('number ordering progresses to a missing-number round', async ({ page }) => {
    await page.goto('/games/sorting');
    const cards = page.getByRole('group', { name: '숫자 카드' });
    for (const count of [3, 4]) {
      for (let number = 1; number <= count; number++) {
        await cards.getByRole('button', { name: String(number), exact: true }).click();
        await page.locator('[data-slot="' + (number - 1) + '"]').click();
      }
    }
    await expect(page.getByText('빈칸에 들어갈 숫자를 찾아요!')).toBeVisible();
    await cards.getByRole('button', { name: '2', exact: true }).click();
    await expect(page.locator('[data-slot="1"]')).toHaveText('2');
  });
});
