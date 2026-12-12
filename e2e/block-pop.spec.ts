import { expect, test, type Page } from '@playwright/test';
import { findLines, openStage, placePiece, STAGE_COUNT, type Board } from '../src/lib/block-pop';

async function prepare(page: Page, language: 'ko' | 'en' = 'ko') {
  await page.addInitScript((lang) => {
    localStorage.setItem('kidsedu-settings', JSON.stringify({
      state: { onboarded: true, language: lang, sfxEnabled: false, volume: 0.8 }, version: 1,
    }));
  }, language);
}

test('opens from the illustrated catalog and teaches one square, a crossing, then a larger board', async ({ page }) => {
  await prepare(page);
  await page.goto('/games');
  const hero = page.getByRole('link', { name: '블록 팡팡 시작' });
  await expect(hero).toBeVisible();
  for (const id of ['block-pop', 'little-market', 'shape-explorer', 'pattern-garden']) {
    const art = page.locator('.game-artwork-story img[src$="/' + id + '.jpg"]');
    await expect.poll(() => art.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  }
  await hero.click();
  const board = page.getByRole('group', { name: '블록 보드' });
  await expect(board.getByRole('button')).toHaveCount(16);
  await board.getByRole('button', { name: '1행 1열, 빈칸' }).click();
  await expect(page.getByRole('status')).toContainText('다른 빈칸');
  const hint = board.getByRole('button', { name: '4행 4열, 빈칸' });
  await expect(hint).toHaveAttribute('data-hint', 'true');
  await hint.click();
  await expect(page.getByRole('status')).toContainText('1줄 팡!');
  await expect(board.locator('[data-filled="true"]')).toHaveCount(0);

  await page.getByRole('button', { name: '다음 스테이지' }).click();
  await expect(board.getByRole('button')).toHaveCount(36);
  await board.getByRole('button', { name: '6행 5열, 빈칸' }).click();
  await expect(page.getByRole('status')).toContainText('2줄 팡!');
  await expect(board.locator('[data-filled="true"]')).toHaveCount(0);

  await page.getByRole('button', { name: '다음 스테이지' }).click();
  await expect(board.getByRole('button')).toHaveCount(64);
  await board.getByRole('button', { name: '8행 7열, 빈칸' }).click();
  await page.getByRole('button', { name: '블록 2, 3칸' }).click();
  await board.getByRole('button', { name: '6행 6열, 빈칸' }).click();
  await expect(page.getByRole('status')).toContainText('연속 2번');
  await page.getByRole('button', { name: '다음 스테이지' }).click();
  const picker = page.getByRole('combobox', { name: '스테이지 선택' });
  await expect(picker).toHaveValue('3');
  await page.reload();
  await expect(picker).toHaveValue('3');
  await expect(picker.getByRole('option')).toHaveCount(4);
  await picker.selectOption('0');
  await expect(board.getByRole('button')).toHaveCount(16);
  const records = await page.evaluate(() => JSON.parse(localStorage.getItem('kidsedu-gamification')!).state.gameRecords);
  expect(records).toEqual([expect.objectContaining({ gameId: 'block-pop', runId: 'block-pop:stage-3', stars: 3 })]);
});

test('supports dragging a block to the indicated square', async ({ page }) => {
  await prepare(page);
  await page.goto('/games/block-pop');
  const tile = page.getByRole('button', { name: '블록 1, 1칸' });
  const target = page.getByRole('button', { name: '4행 4열, 빈칸' });
  const from = (await tile.boundingBox())!;
  const to = (await target.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 10 });
  await page.mouse.up();
  await expect(page.getByRole('status')).toContainText('스테이지를 마쳤어요');
  await expect(page.locator('.bp-beam')).toHaveCount(1);
});

test('English keyboard placement works with reduced motion on a small viewport', async ({ page }) => {
  await prepare(page, 'en');
  await page.setViewportSize({ width: 390, height: 740 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/games/block-pop');
  await expect(page.getByRole('heading', { name: 'Block Pop' })).toBeVisible();
  await page.getByRole('button', { name: 'Row 1, column 1, empty' }).focus();
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowDown');
  }
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toContainText('You finished the stage!');
  await expect(page.locator('.bp-effects')).toBeHidden();
  const next = (await page.getByRole('button', { name: 'Next stage' }).boundingBox())!;
  const main = (await page.locator('main').boundingBox())!;
  expect(next.y + next.height).toBeLessThanOrEqual(main.y + main.height);
});

test('all 100 stages open on distinct boards without a completed line', () => {
  const boards = new Set<string>();
  for (let index = 0; index < STAGE_COUNT; index++) {
    const stage = openStage(index);
    expect(stage.goal).toBeGreaterThan(0);
    expect(findLines(stage.board, stage.size).count).toBe(0);
    if (index > 0) expect(stage.hand).toHaveLength(3);
    boards.add(stage.board.map((color) => color ? '#' : '.').join(''));
  }
  expect(boards.size).toBe(100);
});

test('stage 100 has a playable solution and unlocks free play permanently', async ({ page }) => {
  await prepare(page);
  await page.addInitScript(() => {
    if (localStorage.getItem('kidsedu-gamification')) return;
    localStorage.setItem('kidsedu-gamification', JSON.stringify({ state: { blockPopStage: 99 }, version: 1 }));
  });
  const stage = openStage(STAGE_COUNT - 1);
  function solve(board: Board, slot: number, remaining: number): number[] | null {
    if (remaining <= 0) return [];
    const piece = stage.hand[slot];
    if (!piece) return null;
    const moves = board.flatMap((_, origin) => {
      const move = placePiece(board, stage.size, piece, origin);
      return move ? [{ origin, ...move }] : [];
    }).sort((a, b) => b.clear.count - a.clear.count);
    for (const { origin, clear, board: next } of moves) {
      const tail = solve(next, slot + 1, remaining - clear.count);
      if (tail) return [origin, ...tail];
    }
    return null;
  }
  const solution = solve(stage.board, 0, stage.goal!);
  expect(solution).not.toBeNull();

  await page.goto('/games/block-pop');
  const picker = page.getByRole('combobox', { name: '스테이지 선택' });
  await expect(picker).toHaveValue('99');
  const tray = page.getByRole('group', { name: '블록 조각' });
  for (const [slot, origin] of solution!.entries()) {
    await tray.getByRole('button').nth(slot).click();
    await page.locator('[data-cell="' + origin + '"]').click();
  }
  await expect(page.getByRole('status')).toContainText('100스테이지를 모두 마쳤어요');
  await page.getByRole('button', { name: '자유 놀이 시작' }).click();
  await expect(picker).toHaveValue('100');
  await page.reload();
  await expect(picker).toHaveValue('100');
});

test('the enlarged board and the three-piece tray fit vertically on mobile and tablet', async ({ page }) => {
  await prepare(page);
  for (const viewport of [{ width: 390, height: 740, minBoard: 350 }, { width: 768, height: 1024, minBoard: 620 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/games/block-pop');
    const board = page.getByRole('group', { name: '블록 보드' });
    const tray = page.getByRole('group', { name: '블록 조각' });
    await expect(tray.getByRole('button')).toHaveCount(3);
    await expect(board).toBeVisible();
    const field = (await board.boundingBox())!;
    const slots = (await tray.boundingBox())!;
    const main = (await page.locator('main').boundingBox())!;
    expect(field.width).toBeGreaterThanOrEqual(viewport.minBoard);
    expect(slots.y).toBeGreaterThan(field.y + field.height);
    expect(slots.y + slots.height).toBeLessThanOrEqual(main.y + main.height);
  }
});
