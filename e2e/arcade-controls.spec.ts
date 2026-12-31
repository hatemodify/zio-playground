import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    localStorage.setItem(
      'kidsedu-settings',
      JSON.stringify({
        state: { sfxEnabled: false, voiceEnabled: false, onboarded: true },
        version: 1,
      }),
    );
  });
});

for (const [game, start, first, second] of [
  ['tilt-race', '운전 시작', '← 왼쪽', '오른쪽 →'],
  ['cookie-runner', '달리기 시작', '↑ 점프', '↓ 슬라이드'],
]) {
  test(`${game} 모바일에서 카메라 없이 조작하고 멈췄다가 이어서 놀 수 있다`, async ({ page }) => {
    await page.goto('/games/' + game);
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    await button(start).click();
    await expect(button(first)).toBeInViewport({ ratio: 1 });
    await button(first).click();
    if (game === 'tilt-race') await expect(button(first)).toBeDisabled();
    await button(second).click();
    if (game === 'tilt-race') await expect(button(first)).toBeEnabled();
    await button('잠깐 쉬기').click();
    await expect(button(first)).toBeHidden();
    await button('계속하기').click();
    await expect(button(first)).toBeVisible();
    await expect(page.locator('video')).toBeHidden();
  });
}

test('쉬는 동안 두더지 시간이 흐르지 않는다', async ({ page }) => {
  await page.clock.install();
  await page.goto('/games/whack-a-mole');
  await page.getByRole('button', { name: '잠깐 쉬기' }).click();
  await page.clock.runFor(23000);
  await page.getByRole('button', { name: '계속하기' }).click();
  await page.clock.runFor(1200);
  await expect(page.getByLabel('두더지 잡기 게임판')).toBeVisible();
  await expect(page.getByRole('button', { name: '구멍 1', exact: true })).toBeVisible();
});

test('카메라가 없는 기기에서는 버튼 조작을 안내하고 게임을 바로 시작할 수 있다', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'mediaDevices', { value: undefined }));
  for (const [game, camera, start] of [
    ['tilt-race', '카메라 시작', '운전 시작'],
    ['cookie-runner', '카메라 켜기', '달리기 시작'],
  ]) {
    await page.goto('/games/' + game);
    await page.getByRole('button', { name: camera, exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('화면 버튼');
    await expect(page.locator('video')).toBeHidden();
    await page.getByRole('button', { name: start, exact: true }).click();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.getByRole('button', { name: '잠깐 쉬기' })).toBeVisible();
  }
});
