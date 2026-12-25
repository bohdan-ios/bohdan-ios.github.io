// Coordinates are zero based. Sides run clockwise from the top.
// [size, three-star target, wall coordinates, "xy width height side gateOffset"].
document.getElementById('escape').createPuzzle = () => {
    const levels = [
        [5, 4, '', '112101 311211 232122 121232'],
        [5, 6, '', '421224 321231 302114 021100'],
        [5, 7, '', '131212 431204 311221 202130'],
        [5, 7, '', '042100 201130 221211 311221'],
        [5, 9, '11', '332133 212110 002102 122122 042132'],
        [5, 10, '23', '012130 342122 142110 311204 211202'],
        [5, 10, '13', '122103 242120 431231 001210 042114'],
        [5, 11, '12', '321212 201101 441132 031223 002210'],
        [5, 12, '32', '332203 211113 101224 221130 031200'],
        [5, 13, '32', '142103 301212 332222 121232 401221'],
        [5, 12, '21', '032222 231113 302130 102100 221111 312220'],
        [5, 13, '31 32', '201103 132114 331221 302130 111201 021202'],
        [5, 13, '12', '431202 311223 011113 211233 301132 242120'],
        [5, 14, '23', '131112 331201 431120 102131 042121 301224'],
        [5, 14, '33', '021101 112120 311210 032130 142132 421213'],
        [5, 14, '12 11', '222110 401122 331233 202103 231211 421213'],
        [6, 15, '14 13', '002124 342112 021302 123135 113114'],
        [6, 15, '34 33', '021204 212214 002121 042233 131113'],
        [6, 16, '14 11', '122204 101112 412223 343135 332100'],
        [6, 16, '23 11', '052102 201311 131231 343122 031205'],
        [6, 17, '22 21', '011233 312120 131312 521201 031330'],
        [6, 17, '41 34', '422201 452110 252120 441133 212213'],
        [6, 17, '32 34', '411305 052114 353121 511234 211210'],
        [6, 18, '44 21', '511300 121115 012122 222230 031203 551114'],
        [6, 18, '44', '142204 402112 421225 222233 341131 541123'],
        [6, 19, '14 23', '422115 341230 241101 313121 112124 011210'],
        [6, 19, '14 22 13', '412113 432200 211120 052131 002111 242102'],
        [6, 20, '23 32 12 34', '201201 101212 411221 151134 442131 452102'],
        [6, 20, '32 23 34', '201200 111234 501313 011222 331132 251102'],
        [6, 20, '32 41 14', '021214 242123 122131 331105 101211 421232'],
        [6, 21, '13 32 33', '511210 441134 102103 241223 021322 112213 401133'],
        [6, 21, '12 23 11', '143101 322214 052121 041133 011320 301104 511200'],
        [6, 22, '12 13 22', '441200 101214 201225 001232 313134 232211 301113'],
        [6, 22, '32 13', '202213 252104 521223 022134 231231 451120 412135'],
        [6, 23, '34 43 42', '452103 022115 321225 012134 212132 202135 401100'],
        [6, 23, '41 12 33', '451104 501313 001221 031231 241205 311211 141222'],
        [6, 23, '31 13 11', '323123 122101 152113 332134 102132 231200 501103'],
        [6, 24, '12 33 21', '352101 001110 422121 032234 342123 012133 301213'],
        [6, 25, '24 13', '312104 013115 321134 053121 332212 531320 511203'],
        [6, 26, '41 33 21 31', '442101 223115 131224 231130 011210 242135 052114'],
        [6, 25, '23 24 34 22', '112122 322210 521204 021234 511130 121331 541221 001225'],
        [6, 26, '44 43', '402234 221305 101310 323120 212123 541213 011232 031201'],
        [6, 26, '34 43', '451105 012111 301231 223122 021204 052134 541203 241212'],
        [6, 26, '12 43', '501303 151112 251124 132131 201205 222133 042100 352120'],
        [6, 27, '33 34', '221212 402100 012123 202132 053131 131135 042104 022115'],
        [6, 27, '34 23', '211201 531210 022234 421124 012132 141204 241102 452113'],
        [6, 28, '43 23', '011300 042214 442121 551130 312232 003111 511234 242102'],
        [6, 29, '12 34 24 31', '511130 431211 112100 321225 032102 352134 202122 011224'],
        [6, 27, '43 31 22', '322122 011211 003102 111231 412100 132124 303130 452133'],
        [6, 28, '22 32 13 24', '022120 342112 152131 301205 101210 353122 232135 402134']
    ];
    const dx = [0, 1, 0, -1], dy = [-1, 0, 1, 0];

    function load(index) {
        const [n, par, walls, blocks] = levels[index];
        const fixed = walls ? walls.split(' ').map(pair => +pair[0] + n * pair[1]) : [];
        const pieces = blocks.split(' ').map(code => {
            const [x, y, w, h, side, gate] = Array.from(code, Number);
            return { start: y * n + x, w, h, side, gate, span: side % 2 ? h : w };
        });
        const initial = pieces.map(piece => piece.start);
        const cells = new Int8Array(n * n);

        function mark(state) {
            cells.fill(-1);
            for (const cell of fixed) cells[cell] = -2;
            state.forEach((cell, i) => {
                if (cell < 0) return;
                const { w, h } = pieces[i];
                for (let row = 0; row < h; row++) {
                    cells.fill(i, cell + n * row, cell + n * row + w);
                }
            });
        }

        // Scan only the leading edge of the block. An exit requires both
        // the correct gate and a slide towards it, never a sideways pass.
        function range(state, i, dir) {
            const { w, h, side, gate } = pieces[i];
            const x = state[i] % n, y = Math.floor(state[i] / n);
            const limit = [y, n - w - x, n - h - y, x][dir];
            const step = dx[dir] + n * dy[dir];
            const edge = state[i] + (dir === 1 ? w - 1 : dir === 2 ? n * (h - 1) : 0);
            for (let d = 1; d <= limit; d++) {
                for (let k = 0; k < (dir % 2 ? h : w); k++) {
                    if (cells[edge + d * step + k * (dir % 2 ? n : 1)] !== -1) {
                        return { limit: d - 1, exit: false };
                    }
                }
            }
            return { limit, exit: side === dir && gate === (dir % 2 ? y : x) };
        }

        function move(state, i, dir, steps = n) {
            if (!(state[i] >= 0) || !(steps > 0)) return null;
            mark(state);
            const { limit, exit } = range(state, i, dir);
            const distance = Math.min(limit, steps);
            const out = exit && distance === limit;
            if (!distance && !out) return null;
            const to = out ? -1 : state[i] + distance * (dx[dir] + n * dy[dir]);
            return { i, dir, distance, to };
        }

        // Search only as far as the next escape. Removing a block can
        // never block a path. All slides that stay on the board are reversible.
        function hint(state) {
            const queue = [{ state, first: null }];
            const visited = new Set([state.join()]);
            for (let head = 0; head < queue.length; head++) {
                const { state: board, first } = queue[head];
                mark(board);
                for (let i = 0; i < board.length; i++) {
                    if (board[i] < 0) continue;
                    const { side } = pieces[i];
                    if (range(board, i, side).exit) return first || move(board, i, side);
                }
                for (let i = 0; i < board.length; i++) {
                    if (board[i] < 0) continue;
                    for (let dir = 0; dir < 4; dir++) {
                        const { limit } = range(board, i, dir);
                        for (let d = 1; d <= limit; d++) {
                            const next = board.slice();
                            next[i] += d * (dx[dir] + n * dy[dir]);
                            const key = next.join();
                            if (visited.has(key)) continue;
                            visited.add(key);
                            queue.push({ state: next, first: first || move(board, i, dir, d) });
                        }
                    }
                }
            }
            return null;
        }
        return { n, par, fixed, pieces, initial, move, hint };
    }
    return { count: levels.length, load, dx, dy };
};
