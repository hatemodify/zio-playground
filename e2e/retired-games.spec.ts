import { test, expect } from '@playwright/test';

const retired = [
  'vehicle-missions',
  'animal-families',
  'picture-words',
  'pattern-garden',
  'word-pictures',
  'first-sound',
  'position-words',
  'daily-routine',
  'mini-festival',
];

test('catalog and old links no longer offer retired games', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'kidsedu-settings',
      JSON.stringify({
        version: 1,
        state: { onboarded: true, stickerThemeChosen: true, sfxEnabled: false },
      }),
    ),
  );
  await page.goto('/games');
  for (const [filter, count] of [
    ['기본 놀이', 22],
    ['심화 놀이', 3],
  ] as const) {
    await page.getByRole('button', { name: filter, exact: true }).click();
    const cards = page.locator('.game-library-card');
    await expect(cards).toHaveCount(count);
    const ids = await cards.evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('aria-describedby')?.slice(5)),
    );
    expect(ids.filter((id) => retired.includes(id!))).toEqual([]);
    await cards
      .locator('img')
      .evaluateAll(async (images: HTMLImageElement[]) => Promise.all(images.map((img) => img.decode())));
  }
  for (const id of retired) {
    await page.goto('/games/' + id);
    await expect(page).toHaveURL('/games');
  }
});

test('retired mistakes and unfinished activities stay out of practice and home', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'kidsedu-settings',
      JSON.stringify({ version: 1, state: { onboarded: true, stickerThemeChosen: true } }),
    );
    localStorage.setItem(
      'kidsedu-journey',
      JSON.stringify({
        version: 1,
        state: {
          lesson: null,
          game: 'daily-routine',
          days: {},
          friend: 'bear',
          hat: 'none',
          misses: ['position-words', 'little-market'].map((gameId) => ({
            gameId,
            count: 1,
            question: { prompt: gameId, answer: '1', options: ['1', '2'] },
          })),
        },
      }),
    );
  });
  await page.goto('/practice');
  await expect(page.getByRole('heading', { name: 'little-market' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '다시 풀기 · 1' })).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('link', { name: /다시 풀기/ })).toBeVisible();
  await expect(page.locator('[href*="daily-routine"]')).toHaveCount(0);
  await page.goto('/games/matching?category=hangul');
  await expect(page.locator('main').getByRole('button', { name: '한글', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});
