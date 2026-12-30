import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { HANGUL_DATA } from '../src/data/hangul';
import { ENGLISH_DATA } from '../src/data/english';
import { hasPicture } from '../src/data/picture-content';
import { buildVoiceLines, lessonClip } from '../src/data/voice-lines';
import { GAME_CONFIGS } from '../src/data/game-configs';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function setup(page: Page) {
  await page.addInitScript(() => {
    if (localStorage.getItem('kidsedu-settings')) return;
    localStorage.setItem(
      'kidsedu-settings',
      JSON.stringify({ version: 1, state: { onboarded: true, sfxEnabled: false, stickerThemeChosen: true } }),
    );
    localStorage.setItem(
      'kidsedu-progress',
      JSON.stringify({ version: 1, state: { nickname: '지오', items: {} } }),
    );
  });
}
async function gate(page: Page) {
  await page.goto('/settings');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const nums = await dialog.locator('span.text-4xl').allTextContents();
  for (const digit of String(Number(nums[0]) + Number(nums[1]))) await button(page, digit).click();
  await expect(page.getByText('전체 진행도')).toBeVisible();
}

test('each learning word has its own matching voice line and file', () => {
  const lines = buildVoiceLines();
  const words = new Map(lines.map((l) => [l.id, l.text]));
  expect(words.size).toBe(lines.length);
  for (const item of [...HANGUL_DATA, ...ENGLISH_DATA]) {
    if (!hasPicture(item.wordImage)) continue;
    const word = 'word' in item ? item.word : item.representativeWord;
    const id = lessonClip('word' in item ? 'en' : 'ko', item.wordImage, word);
    expect(words.get(id), item.id).toBe(word);
  }
  for (const { id } of lines)
    expect(readFileSync('public/assets/audio/' + id + '.mp3').length, id).toBeGreaterThan(300);
});

test('an unavailable sound reveals a usable hint', async ({ page }) => {
  await setup(page);
  await page.route('**/assets/audio/**', (r) => r.abort());
  await page.goto('/games/listen-find');
  await button(page, '같이 시작하기').click();
  await button(page, '듣기').click();
  await expect(page.getByTestId('listen-hint')).toBeVisible();
  await expect(page.getByText(/소리를 불러오지 못했어요/)).toBeVisible();
});

test('profile totals, calendar day review, attainable rewards and adaptive difficulty', async ({ page }) => {
  await setup(page);
  await page.clock.setFixedTime(new Date('2026-12-29T08:00:00'));
  await page.goto('/');
  await page.evaluate(() => {
    const at = new Date('2026-12-28T22:30:00').toISOString();
    const shape = {
      id: 'shape-circle',
      category: 'shapes',
      character: '○',
      tracingStage: 3,
      completed: true,
      attempts: 1,
      bestScore: 0,
      lastPracticedAt: at,
    };
    localStorage.setItem(
      'kidsedu-progress',
      JSON.stringify({ version: 1, state: { items: { [shape.id]: shape }, nickname: '지오' } }),
    );
    const record = {
      completedAt: at,
      score: 1,
      stars: 3,
      gameId: 'little-market',
      difficulty: 'easy',
      category: 'numbers',
      duration: 5,
    };
    localStorage.setItem(
      'kidsedu-gamification',
      JSON.stringify({
        version: 1,
        state: { gameRecords: [record, record, { ...record, gameId: 'free-draw', stars: 2 }], totalStars: 8 },
      }),
    );
  });
  await page.reload();
  await expect(button(page, '게임 - 2/' + GAME_CONFIGS.length + ' 완료')).toBeVisible();
  await expect(button(page, '동그라미 복습하기')).toBeVisible();
  await expect(page.getByText('별 3개 도전!')).toHaveCount(0);
  await gate(page);
  await expect(page.getByText('1 / 248 완료')).toBeVisible();
  await page.goto('/games/little-market');
  await expect(page.getByRole('button', { name: /할 수 있어요/ })).toHaveAttribute('aria-pressed', 'true');
  await button(page, '같이 시작하기').click();
  await expect(page.getByText('1 / 8 탐험')).toBeVisible();
});

test('continue the same question, review a missed item and save progress across reload', async ({ page }) => {
  await setup(page);
  await page.clock.setFixedTime(new Date('2026-12-29T12:00:00'));
  await page.goto('/games/little-market');
  await button(page, '같이 시작하기').click();
  await button(page, '주문 확인').click();
  await button(page, '한 개 담기').click();
  await button(page, '주문 확인').click();
  await button(page, '다음 탐험').click();
  await button(page, '한 개 담기').click();
  await page.goto('/');
  await page.getByRole('link', { name: /이어서 놀기/ }).click();
  await expect(page.getByText('2 / 6 탐험')).toBeVisible();
  await expect(page.getByText('내 바구니')).toContainText('1개');
  await page.goto('/');
  await page.getByRole('link', { name: /다시 풀기/ }).click();
  await button(page, '2').click();
  await expect(page.getByRole('status')).toContainText('한 번 더');
  await button(page, '1').click();
  await button(page, '다음').click();
  await page.reload();
  await expect(page.getByText('다 풀었어요!')).toBeVisible();
  for (const date of ['2026-12-30', '2027-01-02']) {
    await expect(page.getByText('다음 복습 · ' + date)).toBeVisible();
    await page.clock.setFixedTime(new Date(date + 'T12:00:00'));
    await page.goto('/');
    await page.getByRole('link', { name: /다시 풀기/ }).click();
    await button(page, '1').click();
    await button(page, '다음').click();
  }
  await expect(page.getByText('다 풀었어요!')).toBeVisible();
  await expect(page.getByText(/다음 복습/)).toHaveCount(0);
});

test('new controller keeps deep link after onboarding', async ({ page }) => {
  const url = '/games/motion-poc/remote?game=cookie-runner';
  await page.goto(url);
  await page.getByRole('button', { name: /여아용/ }).click();
  await button(page, '시작하기').click();
  await page.getByPlaceholder('이름을 입력해줘').fill('테스트');
  await button(page, '다음').click();
  await button(page, '학습 시작!').click();
  await expect(page).toHaveURL(url);
  await expect(page.getByRole('heading', { name: '달콤한 숲 점프 컨트롤러' })).toBeVisible();
});

test('artwork reopens, child switching isolates drawings and restores originals', async ({ page }) => {
  await setup(page);
  await page.goto('/games/free-draw');
  await button(page, '고양이 스탬프').click();
  await page.locator('canvas').click();
  await button(page, '저장').click();
  await expect(page.getByText('저장했어요!')).toBeVisible();
  await page.goto('/games/coloring');
  await page.locator('button.art-card').first().click();
  await page.locator('button.region-chip').first().click();
  await button(page, '작품 저장').click();
  await expect(page.getByText('작품함에 저장했어요!')).toBeVisible();
  await page.goto('/gallery');
  await expect(page.locator('article')).toHaveCount(2);
  await page.locator('article button').first().click();
  await page.getByRole('link', { name: '이어서 그리기' }).click();
  await expect(page.locator('button.region-chip').first()).toContainText('✓');
  await gate(page);
  await page.getByLabel('새 아이 이름').fill('하늘');
  await button(page, '추가하고 전환').click();
  await expect(page).toHaveURL('/');
  await page.goto('/gallery');
  await expect(page.getByText(/여기에 모여요/)).toBeVisible();
  await gate(page);
  await button(page, '지오').click();
  await expect(page).toHaveURL('/');
  await page.goto('/gallery');
  await expect(page.locator('article')).toHaveCount(2);
});

test('backup is validated before restore and cannot replace another child', async ({ page }) => {
  await setup(page);
  await gate(page);
  const download = page.waitForEvent('download');
  await button(page, '백업 파일 저장').click();
  const path = await (await download).path();
  const input = page.locator('input[type=file]');
  await input.setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"format":"bogus"}'),
  });
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByTestId('backup-preview')).toHaveCount(0);
  await page.getByLabel('새 아이 이름').fill('다른아이');
  await button(page, '추가하고 전환').click();
  await expect(page).toHaveURL('/');
  await gate(page);
  await input.setInputFiles(path);
  await expect(page.getByTestId('backup-preview')).toContainText('지오');
  await expect(button(page, '현재 기록 교체')).toHaveCount(0);
  await button(page, '새 프로필로 저장').click();
  await expect(page).toHaveURL('/');
  await expect(page.getByText('지오', { exact: true })).toBeVisible();
});

test('picnic story reaches the last chapter and pays once', async ({ page }) => {
  await setup(page);
  await page.goto('/games/picnic-trip');
  await button(page, '같이 시작하기').click();
  const fruit = await page.locator('.picnic-mat strong').innerText();
  await button(page, fruit).click();
  for (let i = 0; i < 2; i++) await button(page, '하나 담기').click();
  await button(page, '준비 끝').click();
  await button(page, '토끼').click();
  await button(page, '여우').click();
  await button(page, '포도').click();
  await expect(page.getByText('함께 먹으니 더 맛있어요!')).toBeVisible();
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('kidsedu-gamification')!).state.gameRecords),
  ).toMatchObject([{ gameId: 'picnic-trip', stars: 3 }]);
});

test('motion game can finish without camera access', async ({ page }) => {
  await setup(page);
  await page.goto('/games/forest-moves');
  await button(page, '같이 시작하기').click();
  await button(page, '카메라 켜기').click();
  await expect(page.getByRole('status')).toContainText('카메라를 쓸 수');
  for (let i = 0; i < 4; i++) {
    await expect(page.getByTestId('move-prompt')).toHaveText(/왼쪽|오른쪽/);
    await button(page, await page.getByTestId('move-prompt').innerText()).click();
  }
  await expect(page.getByText('모든 동작을 해냈어요!')).toBeVisible();
});

test('world progress unlocks the next chapter and a persistent friend', async ({ page }) => {
  await setup(page);
  await page.goto('/');
  await page.evaluate(() => {
    const items = Object.fromEntries(
      [1, 2, 3].map((n) => ['number-' + n, { id: 'number-' + n, category: 'numbers', completed: true }]),
    );
    localStorage.setItem(
      'kidsedu-progress',
      JSON.stringify({ state: { items, nickname: '지오' }, version: 1 }),
    );
    localStorage.setItem(
      'kidsedu-gamification',
      JSON.stringify({
        state: {
          totalStars: 4,
          gameRecords: [{ gameId: 'little-market', stars: 3, completedAt: new Date().toISOString() }],
        },
        version: 1,
      }),
    );
  });
  await page.goto('/journey');
  await button(page, '토끼').click();
  await page.getByRole('button', { name: /꽃/ }).click();
  await expect(page.locator('a[href="/hangul/ㄱ"]')).toBeVisible();
  await page.reload();
  await expect(button(page, '토끼')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('companion')).toContainText('🌼');
});

test('two independent devices exchange a real WebRTC backup before saving', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(60000);
  const receiver = await browser.newPage({ baseURL });
  try {
    for (const p of [page, receiver]) {
      await setup(p);
      await gate(p);
      await p.getByText('Wi-Fi 기기 동기화', { exact: true }).click();
    }
    await button(page, '1. 보낼 기기에서 연결 정보 만들기').click();
    const offer = await page.locator('textarea[readonly]').inputValue({ timeout: 18000 });
    await receiver.getByLabel('연결 정보 입력').fill(offer);
    await button(receiver, '2. 받을 기기에서 응답 만들기').click();
    const answer = await receiver.locator('textarea[readonly]').inputValue({ timeout: 18000 });
    await page.getByLabel('연결 정보 입력').fill(answer);
    await button(page, '3. 연결 완료').click();
    await button(page, '현재 아이 기록 보내기').click({ timeout: 10000 });
    await expect(receiver.getByTestId('backup-preview')).toContainText('지오');
    await expect(page.getByText(/전달했어요/)).toBeVisible();
    await button(receiver, '새 프로필로 저장').click();
    await expect(receiver).toHaveURL('/');
    expect(
      await receiver.evaluate(() => JSON.parse(localStorage.getItem('kidsedu-profiles')!).ids.length),
    ).toBe(2);
  } finally {
    await receiver.close();
  }
});

test('daily course returns home after each trace, counts one game and resets tomorrow', async ({ page }) => {
  await setup(page);
  await page.clock.setFixedTime(new Date('2026-12-29T11:00:00'));
  await page.goto('/');
  for (let i = 0; i < 2; i++) {
    await expect(page.locator('.trail-banner')).toContainText(i + '/3');
    await page.locator('.trail-banner .trail-start').click();
    const canvas = page.locator('canvas').last();
    await canvas.waitFor();
    const box = (await canvas.boundingBox())!;
    await page.mouse.move(box.x + 30, box.y + 30);
    await page.mouse.down();
    await page.mouse.move(box.x + 50, box.y + 80, { steps: 4 });
    await page.mouse.up();
    await button(page, '확인').click();
    await page.getByText('잘했어!', { exact: true }).click();
    await expect(page).toHaveURL('/');
  }
  await expect(page.locator('.trail-banner')).toContainText('2/3');
  await page.locator('.trail-banner .trail-start').click();
  await expect(page).toHaveURL(/\/games\//);
  await page.goto('/games/picnic-trip');
  await button(page, '같이 시작하기').click();
  await button(page, await page.locator('.picnic-mat strong').innerText()).click();
  for (let i = 0; i < 2; i++) await button(page, '하나 담기').click();
  await button(page, '준비 끝').click();
  await button(page, '토끼').click();
  await button(page, '여우').click();
  await button(page, '포도').click();
  await page.goto('/');
  await expect(page.locator('.trail-banner')).toContainText('3/3');
  await gate(page);
  await expect(page.getByText('따라쓰기 2', { exact: false })).toBeVisible();
  const download = page.waitForEvent('download');
  await button(page, '백업 파일 저장').click();
  await page.locator('input[type=file]').setInputFiles(await (await download).path());
  await expect(page.getByTestId('backup-preview')).toContainText('학습 완료 2 · 게임 1');
  page.once('dialog', (dialog) => dialog.dismiss());
  await button(page, '현재 기록 교체').click();
  await expect(page).toHaveURL('/settings');
  page.once('dialog', (dialog) => dialog.accept());
  await button(page, '현재 기록 교체').click();
  await expect(page).toHaveURL('/');
  await expect(page.locator('.trail-banner')).toContainText('3/3');
  await page.clock.setFixedTime(new Date('2026-12-30T11:00:00'));
  await page.reload();
  await expect(page.locator('.trail-banner')).toContainText('0/3');
});

test('automatic reading is opt-in and plays the word after the letter', async ({ page }) => {
  await setup(page);
  await page.addInitScript(() => {
    const play = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args: Parameters<typeof play>) {
      if (this.buffer && this.buffer.duration > 0.05)
        document.documentElement.dataset.lines = String(
          Number(document.documentElement.dataset.lines || 0) + 1,
        );
      return play.apply(this, args);
    };
  });
  await gate(page);
  const toggle = page.getByRole('switch', { name: '자동 읽기 켜기/끄기' });
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await toggle.click();
  await page.goto('/hangul/가');
  await button(page, '가 듣기').waitFor();
  await page.locator('main').click({ position: { x: 5, y: 5 } });
  await expect(page.locator('html')).toHaveAttribute('data-lines', '2');
  await page.goto('/games/listen-find');
  await button(page, '같이 시작하기').click();
  await expect(page.locator('html')).toHaveAttribute('data-lines', '1');
});

test('resume the partially sorted sequence without clearing placed cards', async ({ page }) => {
  await setup(page);
  await page.goto('/games/sorting');
  await page.getByRole('group', { name: '숫자 카드' }).getByText('1', { exact: true }).click();
  await page.locator('[data-slot="0"]').click();
  await expect(page.locator('[data-slot="0"]')).toHaveText('1');
  await page.goto('/');
  await page.getByRole('link', { name: /이어서 놀기/ }).click();
  await expect(page.locator('[data-slot="0"]')).toHaveText('1');
  await expect(page.locator('[data-slot="1"]')).toBeEnabled();
});

test('family backups retain new sticker positions and accept the original fifteen places', async ({ page }) => {
  await setup(page);
  await page.goto('/games/animal-playground');
  await button(page, '무지개 성').click();
  await button(page, '꾸미기').click();
  await button(page, '풍선').click();
  await button(page, '돌리기').click();
  await gate(page);
  const download = page.waitForEvent('download');
  await button(page, '백업 파일 저장').click();
  const data = JSON.parse(readFileSync(await (await download).path(), 'utf-8'));
  expect(data.playground.scene).toMatchObject({ theme: 'castle', stickers: [{ id: 'balloon', angle: 30 }] });
  const input = page.locator('input[type=file]');
  const load = () => input.setInputFiles({
    name: 'town.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)),
  });
  data.playground.scene.stickers[0].x = 130;
  await load();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByTestId('backup-preview')).toHaveCount(0);
  data.playground.scene = { theme: 'beach', cells: ['rabbit', ...Array(14).fill(null)] };
  await load();
  await expect(page.getByTestId('backup-preview')).toBeVisible();
  await button(page, '새 프로필로 저장').click();
  await expect(page).toHaveURL('/');
  await page.goto('/games/animal-playground');
  await expect(button(page, '바닷가')).toHaveAttribute('aria-pressed', 'true');
  await expect(button(page, '토끼 스티커 1')).toBeVisible();
});
