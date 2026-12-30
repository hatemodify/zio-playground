import { expect, test, type Page } from '@playwright/test';

const route = '/games/animal-playground';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const saved = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('kidsedu-playground')!).state.scene);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'kidsedu-settings',
      JSON.stringify({
        version: 1,
        state: { onboarded: true, stickerThemeChosen: true, sfxEnabled: false },
      }),
    ),
  );
});

test('opens the original town at the centers of its old cells, edits, reloads and undoes', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('kidsedu-playground')) return;
    const cells = Array(15).fill(null);
    cells[0] = 'excavator';
    cells[7] = 'police-car';
    cells[14] = 'rabbit';
    localStorage.setItem(
      'kidsedu-playground',
      JSON.stringify({ version: 1, state: { scene: { theme: 'construction', cells } } }),
    );
  });
  await page.goto(route);
  await expect(button(page, '공사장')).toHaveAttribute('aria-pressed', 'true');
  await expect(button(page, '굴착기 스티커 1')).toHaveCSS('left', /px/);
  await expect(button(page, '경찰차 스티커 2')).toHaveAttribute('style', /left: 50%; top: 50%/);
  await button(page, '토끼 스티커 3').click();
  for (const action of ['크게', '돌리기', '뒤집기', '복사', '떼기', '되돌리기', '바닷가'])
    await button(page, action).click();
  await page.reload();
  await expect(button(page, '바닷가')).toHaveAttribute('aria-pressed', 'true');
  await expect(button(page, '토끼 스티커 4')).toBeVisible();
  expect((await saved(page)).stickers[3]).toMatchObject({ id: 'rabbit', size: 22, angle: 30, flipped: true });
  await button(page, '모두 지우기').click();
  await expect(button(page, '작품 완성')).toBeDisabled();
  await button(page, '되돌리기').click();
  await expect(page.locator('.placed-sticker')).toHaveCount(4);
});

test('all backgrounds and all sticker sheets decode locally', async ({ page }) => {
  await page.goto(route);
  const landscape = page.locator('.landscape-picker');
  await expect(landscape.locator('button')).toHaveCount(11);
  await landscape.evaluate(async (el) =>
    Promise.all(Array.from(el.querySelectorAll('img'), (img) => img.decode())),
  );
  const paths = new Set<string>();
  for (const label of ['동물', '탈것', '음식', '자연', '소품', '꾸미기']) {
    await button(page, label).click();
    while (true) {
      const sheet = await page.locator('.sticker-sheet img').evaluateAll(async (images: HTMLImageElement[]) =>
        Promise.all(
          images.map(async (img) => {
            await img.decode();
            return img.src;
          }),
        ),
      );
      for (const src of sheet) paths.add(src);
      if (await button(page, '다음 스티커').isDisabled()) break;
      await button(page, '다음 스티커').click();
    }
  }
  expect(paths.size).toBe(107);
});

test('free placement, gallery copy, and one reward per visit', async ({ page }) => {
  await page.goto(route);
  await button(page, '무지개 성').click();
  const board = page.locator('.sticker-picture');
  const box = (await board.boundingBox())!;
  await button(page, '토끼').dragTo(board, { targetPosition: { x: box.width * 0.37, y: box.height * 0.65 } });
  const rabbit = button(page, '토끼 스티커 1');
  await expect(rabbit).toBeVisible();
  expect((await saved(page)).stickers[0].x).toBeCloseTo(37, 0);
  await rabbit.dragTo(board, { targetPosition: { x: box.width * 0.66, y: box.height * 0.71 } });
  expect((await saved(page)).stickers[0].x).toBeCloseTo(66, 0);
  await button(page, '탈것').click();
  await button(page, '경찰차').click();
  await button(page, '꾸미기').click();
  await button(page, '유니콘').click();
  for (let i = 0; i < 2; i++) {
    await button(page, '작품 완성').click();
    await page.getByText('탭하여 계속하기').click();
  }
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('kidsedu-gamification')!).state.gameRecords),
  ).toHaveLength(1);
  await button(page, '모두 지우기').click();
  await page.getByRole('link', { name: /내 작품함/ }).click();
  await expect(page.locator('article')).toHaveCount(1);
  await expect(page.locator('.placed-sticker')).toHaveCount(3);
  await page.locator('article button').click();
  await page.getByRole('link', { name: '이어서 그리기' }).click();
  await expect(page.locator('.placed-sticker')).toHaveCount(3);
  await expect(button(page, '무지개 성')).toHaveAttribute('aria-pressed', 'true');
  await button(page, '유니콘 스티커 3').press('Delete');
  await page.reload();
  await expect(page.locator('.placed-sticker')).toHaveCount(2);
  await page.goto('/gallery');
  await expect(page.locator('.placed-sticker')).toHaveCount(3);
});

test.describe('phone', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });
  test('tap to add once, drag with a finger, then change background without losing stickers', async ({
    page,
  }) => {
    await page.goto(route);
    await button(page, '토끼').tap();
    await expect(page.locator('.placed-sticker')).toHaveCount(1);
    const tile = (await button(page, '토끼 스티커 1').boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const touch = (start: boolean, x: number) =>
      cdp.send('Input.dispatchTouchEvent', {
        type: start ? 'touchStart' : 'touchMove',
        touchPoints: [{ x, y: tile.y + tile.height / 2 }],
      });
    await touch(true, tile.x + tile.width / 2);
    await touch(false, tile.x + tile.width / 2 + 72);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    // Move the horizontal strip as a child would. The ocean is off-screen on phones.
    await button(page, '다음 배경').tap();
    await button(page, '다음 배경').tap();
    await expect(button(page, '바닷속')).toBeInViewport({ ratio: 0.9 });
    await button(page, '바닷속').tap();
    await expect(button(page, '바닷속')).toHaveAttribute('aria-pressed', 'true');
    const scene = await saved(page);
    expect(scene.theme).toBe('ocean');
    expect(scene.stickers[0].x).toBeGreaterThan(65);
    expect(await page.locator('main').evaluate((m) => m.scrollWidth - m.clientWidth)).toBe(0);
  });
});
