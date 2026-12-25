// Run with node --test tests/escape.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const game = {};
runInNewContext(readFileSync(require.resolve('../assets/escape-levels.js'), 'utf8'),
    { document: { getElementById: () => game } });
const { count, load, dx, dy } = game.createPuzzle();

function validate(puzzle, board) {
    const { n, fixed, pieces } = puzzle;
    const used = new Set(fixed);
    board.forEach((cell, i) => {
        if (cell === -1) return;
        const { w, h } = pieces[i];
        assert(cell >= 0 && cell % n + w <= n && Math.floor(cell / n) + h <= n);
        for (let x = 0; x < w; x++) {
            for (let y = 0; y < h; y++) {
                const here = cell + x + y * n;
                assert(!used.has(here), 'overlapping objects');
                used.add(here);
            }
        }
    });
}

test('50 different puzzles with distinct gates and reachable three-star targets', () => {
    assert.equal(count, 50);
    const unique = new Set();
    for (let index = 0; index < count; index++) {
        const puzzle = load(index);
        const { pieces, initial, fixed, n, par } = puzzle;
        const gates = new Set();
        unique.add(JSON.stringify([pieces, fixed]));
        for (const { side, gate, span } of pieces) {
            assert(gate + span <= n);
            for (let k = 0; k < span; k++) {
                const slot = n * side + gate + k;
                assert(!gates.has(slot));
                gates.add(slot);
            }
        }
        const board = initial.slice();
        validate(puzzle, board);
        for (let step = 0; step < par && board.some(cell => cell !== -1); step++) {
            const hint = puzzle.hint(board);
            assert(hint, 'missing hint on level ' + (index + 1));
            const { i, dir, distance, to } = hint;
            assert.deepEqual(puzzle.move(board, i, dir, distance || 1), hint);
            const from = board[i];
            for (let k = 1; k <= distance; k++) {
                board[i] = from + k * (dx[dir] + n * dy[dir]);
                validate(puzzle, board);
            }
            if (to === -1) {
                const { w, h, gate, side } = pieces[i];
                const x = board[i] % n, y = Math.floor(board[i] / n);
                assert.equal(dir, side);
                assert.equal([y, n - x - w, n - y - h, x][dir], 0);
                assert.equal(dir % 2 ? y : x, gate);
            } else assert.equal(board[i], to);
            board[i] = to;
        }
        assert(board.every(pos => pos === -1), 'unreachable target on level ' + (index + 1));
    }
    assert.equal(unique.size, count);
});
