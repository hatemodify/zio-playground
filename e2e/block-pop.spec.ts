import { expect, test, type Page } from '@playwright/test';
import { boardPattern, findLines, openStage, placePiece, STAGE_COUNT, type Board, type Piece } from '../src/lib/block-pop';

async function prepare(page: Page, language: 'ko' | 'en' = 'ko') {
  await page.addInitScript((lang) => {
    localStorage.setItem('kidsedu-settings', JSON.stringify({
      state: { onboarded: true, language: lang, sfxEnabled: false, volume: 0.8 }, version: 1,
    }));
  }, language);
}

async function solveVisibleBoard(page: Page, goal: number) {
  const board = await page.locator('.bp-cell').evaluateAll((cells) =>
    cells.map((cell) => cell.getAttribute('data-filled') === 'true' ? 'mint' as const : null));
  const hand = await page.locator('.bp-piece').evaluateAll((buttons) => buttons.map((button): Piece => ({
    shape: button.getAttribute('data-shape') as Piece['shape'],
    turned: button.getAttribute('data-turned') === 'true', color: 'peach',
  })));
  const stage = { size: Math.sqrt(board.length), board, hand, goal };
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

  return solution!;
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
  await board.locator('[data-filled=false]:not([data-hint])').first().click();
  await expect(page.getByRole('status')).toContainText('다른 빈칸');
  await expect(board.locator('.bp-preview')).toHaveCount(0);
  const hint = board.locator('[data-hint=true]');
  await expect(hint).toHaveAttribute('data-hint', 'true');
  await hint.click();
  await expect(page.getByRole('status')).toContainText('1줄 팡!');
  await expect(board.locator('[data-filled="true"]')).toHaveCount(0);

  await page.getByRole('button', { name: '다음 스테이지' }).click();
  await expect(board.getByRole('button')).toHaveCount(36);
  const [cross] = await solveVisibleBoard(page, 2);
  await board.getByRole('button').nth(cross).click();
  await expect(page.getByRole('status')).toContainText('2줄 팡!');
  await expect(board.locator('[data-filled="true"]')).toHaveCount(0);

  await page.getByRole('button', { name: '다음 스테이지' }).click();
  await expect(board.getByRole('button')).toHaveCount(64);
  const [pair, bar] = await solveVisibleBoard(page, 3);
  await board.getByRole('button').nth(pair).click();
  await page.getByRole('button', { name: '블록 2, 3칸' }).click();
  await board.getByRole('button').nth(bar).click();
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
  const target = page.locator('[data-hint=true]');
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
  const hint = Number(await page.locator('[data-hint=true]').getAttribute('data-cell'));
  await page.getByRole('button', { name: /Row 1, column 1,/ }).focus();
  for (let i = 0; i < hint % 4; i++) await page.keyboard.press('ArrowRight');
  for (let i = 0; i < Math.floor(hint / 4); i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toContainText('You finished the stage!');
  await expect(page.locator('.bp-effects')).toBeHidden();
  const next = (await page.getByRole('button', { name: 'Next stage' }).boundingBox())!;
  const main = (await page.locator('main').boundingBox())!;
  expect(next.y + next.height).toBeLessThanOrEqual(main.y + main.height);
});

test('every stage varies its occupied squares and has a legal opening solution', () => {
  for (let index = 0; index < STAGE_COUNT; index++) {
    const layouts = new Set<string>();
    for (const seed of [0, 0x12345678, 425, 29378, 1111111]) {
      const stage = openStage(index, null, seed);
      layouts.add(boardPattern(stage.board));
      expect(findLines(stage.board, stage.size).count).toBe(0);
      expect(stage.hand).toHaveLength(index === 0 ? 1 : 3);
      let board = stage.board;
      let lines = 0;
      for (const [slot, origin] of stage.solution.entries()) {
        const move = placePiece(board, stage.size, stage.hand[slot], origin)!;
        board = move.board;
        lines += move.clear.count;
      }
      expect(lines).toBeGreaterThanOrEqual(stage.goal!);
      if (seed === 0x12345678) expect(layouts.size).toBe(2);
    }
    expect(layouts.size).toBeGreaterThan(2);
    const first = boardPattern(openStage(index, null, 0).board);
    expect(boardPattern(openStage(index, first, 0).board)).not.toBe(first);
  }
});

test('a new board, reload and returning to a stage reroll the layout without losing progress', async ({ page }) => {
  await prepare(page);
  await page.addInitScript(() => {
    if (!localStorage.getItem('kidsedu-gamification')) {
      localStorage.setItem('kidsedu-gamification', JSON.stringify({ state: { blockPopStage: 57 }, version: 1 }));
    }
  });
  await page.goto('/games/block-pop');
  const picker = page.getByRole('combobox', { name: '스테이지 선택' });
  const pattern = async () => {
    await expect(page.locator('.bp-cell')).toHaveCount(64);
    return page.locator('.bp-cell').evaluateAll((cells) => cells.map((c) => c.getAttribute('data-filled')).join());
  };
  const original = await pattern();
  await page.getByRole('button', { name: '새 판' }).click();
  const next = await pattern();
  expect(next).not.toBe(original);
  await page.reload();
  const reloaded = await pattern();
  expect(reloaded).not.toBe(next);
  await picker.selectOption('0');
  await expect(page.locator('[data-hint=true]')).toHaveCount(1);
  await picker.selectOption('57');
  expect(await pattern()).not.toBe(reloaded);
  await expect(picker.getByRole('option')).toHaveCount(58);
});

test('stage 100 has a playable solution and unlocks free play permanently', async ({ page }) => {
  await prepare(page);
  await page.addInitScript(() => {
    if (localStorage.getItem('kidsedu-gamification')) return;
    localStorage.setItem('kidsedu-gamification', JSON.stringify({ state: { blockPopStage: 99 }, version: 1 }));
  });
  await page.goto('/games/block-pop');
  const picker = page.getByRole('combobox', { name: '스테이지 선택' });
  await expect(picker).toHaveValue('99');
  const solution = await solveVisibleBoard(page, 4);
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
  for (const viewport of [{ width: 320, height: 680, minBoard: 285 }, { width: 390, height: 740, minBoard: 350 }, { width: 768, height: 1024, minBoard: 620 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/games/block-pop');
    const board = page.getByRole('group', { name: '블록 보드' });
    const tray = page.getByRole('group', { name: '블록 조각' });
    await expect(tray.getByRole('button')).toHaveCount(3);
    await expect(board).toBeVisible();
    const field = (await board.boundingBox())!;
    const slots = (await tray.boundingBox())!;
    const main = (await page.locator('main').boundingBox())!;
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    expect(field.width).toBeGreaterThanOrEqual(viewport.minBoard);
    expect(slots.y).toBeGreaterThan(field.y + field.height);
    expect(slots.y + slots.height).toBeLessThanOrEqual(main.y + main.height);
  }
});
