import { expect, test, type Page } from '@playwright/test';
import { stories, storyId, narration, paths, answerOptions } from '../src/data/math-lessons';
import { existsSync } from 'node:fs';

const btn = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kidsedu-progress')!).state);

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    () =>
      localStorage.getItem('kidsedu-settings') ||
      localStorage.setItem(
        'kidsedu-settings',
        JSON.stringify({
          version: 1,
          state: { onboarded: true, stickerThemeChosen: true, voiceEnabled: false, sfxEnabled: false },
        }),
      ),
  );
});

test('each story fits its tray with distinct choices and has narration in both languages', () => {
  expect(new Set(stories.map(storyId)).size).toBe(12);
  for (const story of stories) {
    const { start, change, path } = story;
    const max = paths.find((p) => p.key === path)!.max;
    const end = start + change;
    expect(start).toBeGreaterThan(0);
    expect(start).toBeLessThanOrEqual(max);
    expect(change).not.toEqual(0);
    const options = answerOptions(end, max);
    expect(options).toContain(end);
    expect(new Set(options).size).toBe(3);
    expect(options.every((n) => n >= 0 && n <= max)).toBe(true);
  }
  for (const lang of ['ko', 'en']) {
    const keys = stories.flatMap((s) =>
      ['first', 'action', 'equation', 'inverse'].map((part) => storyId(s) + '-' + part),
    );
    for (const key of [...keys, ...Object.keys(narration)]) {
      const file = 'public/assets/audio/' + lang + '-math-' + key + '.mp3';
      expect(existsSync(file), file).toBe(true);
    }
    expect(existsSync('public/assets/audio/' + lang + '-number-0.mp3')).toBe(true);
  }
});

test('all stories move real counters, allow recounts and connect to inverse equations', async ({ page }) => {
  test.setTimeout(75000);
  await page.goto('/numbers');
  await page.getByRole('link', { name: /덧셈·뺄셈/ }).tap();
  const tray = page.getByRole('group', { name: '간식 쟁반' });
  const choices = page.getByRole('group', { name: '개수 고르기' });
  const eq = page.getByTestId('math-equation');
  const clickCounters = async (n: number) => {
    for (let i = 0; i < n; i++) await tray.locator('button:enabled').last().tap();
  };
  await expect(page.locator('[data-voice-clip]')).toHaveCount(0);
  for (const [i, story] of stories.entries()) {
    const { start, change, path } = story;
    const more = change > 0;
    const end = start + change;
    await expect(tray.locator('button:enabled')).toHaveCount(start);
    await expect(choices).toHaveCount(0);
    await clickCounters(start);
    if (path === 'five' || path === 'ten') {
      await btn(page, more ? '꺼내기' : '더 담기').tap();
      await expect(page.getByRole('alert')).toContainText(more ? '많아져요' : '적어져요');
      await btn(page, more ? '더 담기' : '꺼내기').tap();
    }
    if (more) {
      for (let n = 0; n < change; n++) await page.locator('.snack-reserve button:enabled').first().tap();
      await expect(tray.locator('[data-added=true]')).toHaveCount(change);
    } else {
      await clickCounters(-change);
      await expect(tray.locator('[data-removed=true]')).toHaveCount(-change);
    }
    await expect(tray.locator('button:enabled')).toHaveCount(end);
    await expect(eq).toHaveCount(0);
    const wrong = choices
      .locator('button')
      .filter({ hasNotText: new RegExp('^' + end + '$') })
      .first();
    await wrong.tap();
    await expect(eq).toHaveCount(0);
    await expect(page.locator('.math-response')).toContainText(end ? '다시 짚어' : '비어 있어요');
    await clickCounters(end);
    await expect(tray.locator('[data-counted=true]')).toHaveCount(end);
    await choices.getByRole('button', { name: String(end), exact: true }).tap();
    const expression = start + ' ' + (more ? '+' : '−') + ' ' + Math.abs(change) + ' = ' + end;
    await expect(eq).toHaveText(expression);
    await btn(page, '반대로 보기').tap();
    await expect(eq).toHaveText(end + ' ' + (more ? '−' : '+') + ' ' + Math.abs(change) + ' = ' + start);
    await expect(tray.locator('img')).toHaveCount(start);
    await btn(page, '원래대로').tap();
    await expect(eq).toHaveText(expression);
    expect((await saved(page)).mathStories).toEqual(stories.slice(0, i + 1).map(storyId));
    if (i < stories.length - 1) await page.getByRole('button', { name: /다음 이야기/ }).tap();
  }
  await page.getByRole('link', { name: '수업 마치기' }).tap();
  await expect(page.locator('.math-cover')).toContainText('12/12');
  await expect(page.getByText('0/50')).toBeVisible();
  expect((await saved(page)).items).toEqual({});
});

test('resumes at the first unfinished story and preserves pre-existing writing records', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 650 });
  await page.goto('/numbers/12');
  await expect(page.locator('[data-ten-frames]')).toBeVisible();
  await page.goto('/numbers/math');
  for (const i of [1, 2]) await btn(page, '세기 ' + i).tap();
  await btn(page, '사과 더 담기 1').tap();
  await page.locator('.math-answers').getByText('3', { exact: true }).tap();
  await expect(page.getByTestId('math-equation')).toBeVisible();
  await page.reload();
  await expect(btn(page, '이야기 2')).toHaveAttribute('aria-current', 'step');
  expect((await saved(page)).items['number-12'].completed).toBe(false);
  await btn(page, '이야기 1').tap();
  await btn(page, '세기 2').tap();
  await expect(btn(page, '세기 2')).toBeDisabled();
  await page.locator('.math-restart').tap();
  await expect(btn(page, '세기 2')).toBeEnabled();
  await page.locator('.math-paths button').last().tap();
  await btn(page, '이야기 3').tap();
  for (let i = 1; i <= 6; i++) await btn(page, '세기 ' + i).tap();
  await btn(page, '더 담기').tap();
  await expect(page.locator('.snack-reserve button')).toHaveCount(4);
  expect(await page.locator('main').evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
});

test('English story prompts and replay load the correct audio', async ({ page }) => {
  await page.goto('/numbers');
  await page.evaluate(() => {
    const settings = JSON.parse(localStorage.getItem('kidsedu-settings')!);
    settings.state.language = 'en';
    settings.state.voiceEnabled = true;
    localStorage.setItem('kidsedu-settings', JSON.stringify(settings));
  });
  await page.goto('/numbers/math');
  await expect(page.locator('.math-story')).toContainText('You have 2 apples.');
  await expect(page.locator('.math-story')).toContainText('Tap each snack');
  const request = page.waitForRequest((req) => req.url().endsWith('/en-math-more-apple-2-add-1-first.mp3'));
  await btn(page, 'Hear the story').tap();
  await request;
  await btn(page, 'Count 1').tap();
  await btn(page, 'Count 2').tap();
  await expect(page.locator('.math-story')).toContainText('Bunny brings 1 apple.');
});

test('ten-frames count each picture once, clear on repeat and reset between numbers', async ({ page }) => {
  await page.goto('/numbers');
  await btn(page, '41–50').click();
  await btn(page, '50 - 쉰').click();
  await expect(page.locator('[data-ten-frames="5"] img')).toHaveCount(50);
  await page.goto('/numbers/2');
  await btn(page, '딸기 2').tap();
  await expect(btn(page, '딸기 2')).toBeDisabled();
  await expect(btn(page, '딸기 2')).toHaveText('1');
  await btn(page, '딸기 1').tap();
  await expect(page.locator('.count-actions strong')).toHaveText('2 / 2');
  await page.locator('.count-actions button').tap();
  await expect(btn(page, '딸기 2')).toBeEnabled();
  await btn(page, '딸기 1').tap();
  await btn(page, '다음').tap();
  await expect(page.locator('.count-actions strong')).toHaveText('0 / 3');
  await expect(page.locator('.counting-panel img')).toHaveCount(3);
});

test('a jamo opens the sample syllable and keeps its vowel when returning to the list', async ({ page }) => {
  await page.goto('/hangul/ㄱ');
  await page.locator('.syllable-examples a').first().tap();
  await expect(page.getByLabel('글자 조합')).toHaveText('ㄱ + ㅣ = 기');
  await page.getByRole('link', { name: '가나다 글자 목록' }).tap();
  await expect(btn(page, 'ㅣ 모음 글자')).toHaveAttribute('aria-pressed', 'true');
  await expect(btn(page, '기 - 기린')).toBeVisible();
});

test('choosing the lowercase letter changes the word and resets on the next lesson', async ({ page }) => {
  await page.goto('/english/A');
  await expect(page.locator('.word-sample')).toContainText('Apple');
  await page.locator('.letter-pair button').filter({ hasNotText: 'a' }).first().tap();
  await expect(page.locator('.letter-pair h2')).toContainText('다시');
  await btn(page, 'a').tap();
  await expect(page.locator('.word-sample')).toContainText('apple');
  await expect(page.locator('.letter-pair h2')).toContainText('같은 글자');
  await btn(page, '다음').tap();
  await expect(page.locator('.word-sample')).toContainText('Bear');
  await expect(btn(page, 'b')).toHaveAttribute('aria-pressed', 'false');
});
