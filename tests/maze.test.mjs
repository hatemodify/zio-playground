import assert from 'node:assert/strict';
import test from 'node:test';
import { canStep, generateMaze, DIRS, neighbourOf } from '../src/lib/maze.ts';

function verify(maze) {
  const { size, solution, walls } = maze;
  const reached = new Set([solution[0]]);
  let links = 0;
  for (const cell of reached) {
    for (const dir of DIRS) {
      const next = neighbourOf(size, cell, dir);
      const blocked = Boolean(walls[cell] & dir.bit);
      if (next === null) {
        assert.ok(blocked);
        continue;
      }
      assert.equal(blocked, Boolean(walls[next] & dir.opposite));
      if (!blocked) {
        reached.add(next);
        links++;
      }
    }
  }
  // A connected board with V - 1 undirected edges has exactly one solution.
  assert.equal(reached.size, size * size);
  assert.equal(links / 2, reached.size - 1);
  assert.equal(new Set(solution).size, solution.length);
  assert.ok(solution.length > size);
  for (let i = 1; i < solution.length; i++) assert.ok(canStep(maze, solution[i - 1], solution[i]));
}

for (const size of [5, 7, 9]) {
  test(`${size}×${size} 미로 3단계와 교체 미로는 모두 연결되고 출발점과 도착점이 각각 다르다`, () => {
    let seed = size;
    const next = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 2 ** 32;
    for (let run = 0; run < 100; run++) {
      const boards = [];
      for (let round = 0; round < 4; round++) {
        const maze = generateMaze(size, boards, next);
        verify(maze);
        for (const other of boards) {
          assert.notEqual(maze.solution[0], other.solution[0]);
          assert.notEqual(maze.solution.at(-1), other.solution.at(-1));
          assert.notDeepEqual(maze.walls, other.walls);
          assert.notEqual(maze.theme, other.theme);
        }
        boards.push(maze);
      }
    }
  });
}
