document.getElementById('escape').createGame = api => {
    'use strict';
    const { field } = api;
    const root = field.parentElement;
    const { count, load, dx, dy } = document.getElementById('escape').createPuzzle();
    const art = document.getElementById('escape').createArt();
    const names = ['Red star', 'Blue diamond', 'Yellow circle', 'Green triangle',
        'Purple heart', 'Orange plus', 'Turquoise hexagon', 'Pink square'];
    const worlds = ['Cloud Cove', 'Peach Peaks', 'Mint Meadow', 'Lilac Lagoon', 'Starlight Bay'];
    const directions = ['up', 'right', 'down', 'left'];
    const key = 'colorEscape.v1';
    const shapes = {
        levels: '<rect x="3" y="3" width="9" height="9" rx="2.3"/><rect x="16" y="3" width="9" height="9" rx="2.3"/><rect x="3" y="16" width="9" height="9" rx="2.3"/><rect x="16" y="16" width="9" height="9" rx="2.3"/>',
        undo: '<path d="M11 4Q12 3 12 5V9C23 9 26 16 24 23Q23 25 22 23Q20 15 12 16V20Q12 22 10 21L2 14Q.5 12.5 2 11Z"/>',
        hint: '<path d="M11 22H17M12.5 25H15.5" stroke="#75451b" stroke-width="2.5" stroke-linecap="round"/><path fill="#fffad5" stroke="#ba6720" stroke-width="1.8" d="M10 19C10 15 6 15 6 10a8 8 0 1116 0c0 5-4 5-4 9Z"/><path d="M11 10l3 3 3-3m-3 3v5" fill="none" stroke="#ffac16" stroke-width="2.2" stroke-linecap="round"/>',
        restart: '<path d="M21.2 6.6A10.3 10.3 0 1024 17" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linecap="round"/><path d="M24 1Q26 0 26 2V11Q26 12 25 12H16Q14 12 15 10Z"/>',
        lock: '<rect x="5" y="11" width="18" height="14" rx="4"/><path d="M9 12V8A5 5 0 0119 8V12" fill="none" stroke="currentColor" stroke-width="3"/>',
        star: '<path d="M13 2Q14 0 15 2L19 9 26 10Q28 10 26 12L21 18 22 25Q22 27 20 26L14 23 7 26Q5 27 6 24L7 18 2 12Q0 10 2 10L9 9Z"/>',
        close: '<path d="M7 7L21 21M7 21L21 7" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>'
    };
    const icon = name => '<svg viewBox="0 0 28 28" fill="currentColor" aria-hidden="true">' + shapes[name] + '</svg>';
    const sky = document.createElement('div');
    sky.className = 'ce-sky';
    sky.setAttribute('aria-hidden', 'true');
    sky.innerHTML = '<i></i>'.repeat(6) + '<b></b>'.repeat(8);
    root.prepend(sky);
    field.innerHTML = `
        <div class="ce-layout">
            <div class="ce-header">
                <button class="ce-levels" aria-label="Choose level">${icon('levels')}</button>
                <h3></h3>
                <div class="ce-moves"></div>
            </div>
            <div class="ce-board" role="group" aria-label="Puzzle board"></div>
            <div class="ce-bottom">
                <p class="ce-tip" role="status"></p>
                <div class="ce-actions">
                    <button class="ce-undo">${icon('undo')}Undo</button>
                    <button class="ce-hint">${icon('hint')}Hint</button>
                    <button class="ce-restart">${icon('restart')}Restart</button>
                </div>
            </div>
        </div>
        <div class="ce-overlay" hidden><section role="dialog" aria-modal="true" aria-labelledby="ce-title"></section></div>`;
    const find = s => field.querySelector(s);
    const layout = find('.ce-layout'), grid = find('.ce-board'), tip = find('.ce-tip');
    const overlay = find('.ce-overlay'), panel = find('section');
    const pause = root.querySelector('.game-pause');
    const star = icon('star');
    const intro = 'Slide each block to its matching gate';
    const rating = value => '<span class="ce-stars" aria-label="' + value + ' of 3 stars">' +
        [1,2,3].map(j => '<i class="' + (j <= value ? 'earned' : '') + '">' + star + '</i>').join('') + '</span>';

    let level = 0, game, board, history = [], stars = Array(count).fill(0);
    let drag, animation, suggested, selected = -1, pendingWin = false;
    let frame = 0, entrance = 0, dirty = true, left, top, unit, particles = [];
    let resume;
    const world = () => Math.floor(level / 10);
    function progress() {
        const first = stars.indexOf(0);
        return first < 0 ? count - 1 : first;
    }
    try {
        const data = JSON.parse(localStorage.getItem(key));
        if (Array.isArray(data?.stars) && data.stars.length === count &&
            data.stars.every(s => Number.isInteger(s) && s >= 0 && s <= 3)) {
            stars = data.stars;
            if (Number.isInteger(data.level) && data.level >= 0 && data.level <= progress()) {
                level = data.level;
                resume = data.moves;
            }
        }
    } catch { /* Session only when storage is unavailable. */ }
    function save() {
        try {
            localStorage.setItem(key, JSON.stringify({ stars, level: pendingWin ? Math.min(level+1,count-1) : level,
                moves: pendingWin ? [] : history.map(move => [move.i, move.dir, move.distance]) }));
        } catch { /* Playable without local storage. */ }
    }
    function updateHud() {
        find('h3').textContent = 'Level ' + (level + 1);
        find('.ce-moves').innerHTML = 'Moves <b>' + history.length + '</b><span></span>' + star + ' Goal <b>' + game.par + '</b>';
        find('.ce-undo').disabled = !history.length;
        tip.textContent = level === 0 ? intro : level === 4 ? 'Stone blocks stay in place' :
            worlds[world()] + '  ·  ' + board.filter(p => p >= 0).length + ' left';
        dirty = true;
    }
    function closePanel() {
        overlay.hidden = true;
        layout.inert = false;
        pause.inert = false;
        root.classList.remove('ce-dialog');
        field.focus({ preventScroll: true });
    }
    function showPanel(html) {
        drag = null;
        panel.innerHTML = html;
        layout.inert = true;
        pause.inert = true;
        root.classList.add('ce-dialog');
        overlay.hidden = false;
        panel.querySelector('[autofocus], .ce-current')?.focus({ preventScroll: true });
    }
    function levels(page = world()) {
        if (pendingWin && overlay.hidden) return;
        const first = page * 10;
        const total = stars.reduce((a,b) => a+b, 0);
        const buttons = stars.slice(first, first+10).map((s, j) => {
            const i = first+j, locked = i > progress();
            return `<button data-level="${i}" class="${i === level ? 'ce-current' : ''}"
                aria-label="Level ${i+1}, ${locked ? 'locked' : s+' stars'}" ${locked ? 'disabled' : ''}>
                ${i+1}${locked ? icon('lock') : rating(s)}</button>`;
        }).join('');
        showPanel(`<button class="ce-close" aria-label="Close levels">${icon('close')}</button>
            <h3 id="ce-title">Levels</h3>
            <p>${star} ${total} / ${count * 3}</p>
            <div class="ce-pages">
                <button aria-label="Previous world" ${page ? '' : 'disabled'}>‹</button>
                ${worlds[page]}
                <button aria-label="Next world" ${page < worlds.length-1 ? '' : 'disabled'}>›</button>
            </div>
            <div class="ce-grid">${buttons}</div>`);
        find('.ce-close').onclick = () => pendingWin ? results() : closePanel();
        find('.ce-pages button').onclick = () => levels(page-1);
        find('.ce-pages button:last-child').onclick = () => levels(page+1);
        panel.querySelectorAll('[data-level]').forEach(btn => btn.onclick = () => {
            const next = Number(btn.dataset.level);
            if (next === level && !pendingWin) closePanel();
            else start(next);
        });
        if (!find('.ce-current')) find('.ce-close').focus({ preventScroll: true });
    }
    function results() {
        const last = level === count-1;
        showPanel(`<h3 id="ce-title">${last ? 'All 50 cleared!' : 'Level ' + (level+1) + ' clear!'}</h3>
            ${rating(award())}
            <p>${history.length} moves &nbsp; · &nbsp; Goal ${game.par}</p>
            <button class="ce-next" autofocus>${last ? 'All levels' : 'Next level →'}</button>
            <div class="ce-options"><button>Play again</button><button>${last ? 'First level' : 'Levels'}</button></div>`);
        find('.ce-next').onclick = () => last ? levels() : start(level+1);
        find('.ce-options button').onclick = () => start(level);
        find('.ce-options button:last-child').onclick = () => last ? start(0) : levels();
    }
    function start(index, moves) {
        level = index;
        game = load(level);
        board = game.initial.slice();
        history = [];
        if (Array.isArray(moves)) {
            for (const m of moves) {
                if (!Array.isArray(m) || m.length !== 3 || !m.every(Number.isInteger) ||
                    m[0] < 0 || m[0] >= board.length || m[1] < 0 || m[1] > 3 || m[2] < 0) break;
                const step = game.move(board, m[0], m[1], m[2] || 1);
                if (!step || step.distance !== m[2]) break;
                history.push({ ...step, from: board[step.i] });
                board[step.i] = step.to;
            }
            if (board.every(c => c < 0)) { board = game.initial.slice(); history = []; }
        }
        drag = animation = suggested = null;
        pendingWin = false;
        selected = -1;
        particles = [];
        art.clear();
        closePanel();
        root.dataset.world = world();
        entrance = api.reduced ? 0 : 26;
        updateHud();
        resize();
        save();
    }
    function resize() {
        if (!game) return;
        drag = null;
        const { offsetLeft, offsetTop, clientWidth, clientHeight } = grid;
        unit = Math.min(clientWidth / (game.n+1.45), clientHeight / ((game.n+1.98)*art.aspect));
        left = offsetLeft + (clientWidth - unit*game.n) / 2;
        top = offsetTop + (clientHeight - unit*(game.n+.17)*art.aspect) / 2;
        dirty = true;
    }
    const award = () => history.length <= game.par ? 3 : history.length <= Math.ceil(game.par*1.5) ? 2 : 1;
    function finishAnimation() {
        if (animation?.to === -1 && !animation.undo && !api.reduced) burst(animation);
        animation = null;
        if (pendingWin && overlay.hidden) results();
        dirty = true;
    }
    function play(move, offset = 0) {
        if (!move || pendingWin) return;
        const { i, dir, distance, to } = move;
        const from = board[i];
        history.push({ ...move, from });
        board[i] = to;
        selected = -1;
        suggested = null;
        pendingWin = board.every(v => v < 0);
        if (pendingWin) stars[level] = Math.max(stars[level], award());
        save();
        updateHud();
        const duration = (to === -1 ? 15 : 7) + Math.min(8, Math.ceil(Math.abs(distance-offset)*2));
        animation = { i, dir, from, to, distance, offset, duration, t: 0 };
        if (api.reduced) finishAnimation();
    }
    function undo() {
        if (!history.length || pendingWin || !overlay.hidden) return;
        drag = suggested = null;
        selected = -1;
        const step = history.pop();
        board[step.i] = step.from;
        animation = api.reduced ? null : { ...step, offset: 0, undo: true, t: 0, duration: 12 };
        particles = [];
        save();
        updateHud();
    }
    function select(i) {
        selected = i;
        suggested = null;
        const p = game.pieces[i];
        tip.textContent = i < 0 ? intro : names[i] + '  ·  ' + ['Top', 'Right', 'Bottom', 'Left'][p.side] + ' gate';
        dirty = true;
    }
    function hint() {
        if (pendingWin || drag) return;
        const move = game.hint(board);
        if (!move) return;
        selected = move.i;
        suggested = move;
        tip.textContent = names[move.i] + '  ·  ' + directions[move.dir] +
            (move.to < 0 ? ' to exit' : ' ' + move.distance + (move.distance === 1 ? ' space' : ' spaces'));
        dirty = true;
    }
    find('.ce-undo').onclick = undo;
    find('.ce-restart').onclick = () => { if (!pendingWin) start(level); };
    find('.ce-hint').onclick = hint;
    find('.ce-levels').onclick = () => levels();
    function point(e) {
        const r = field.getBoundingClientRect();
        return [(e.clientX - r.left - left)/unit, (e.clientY - r.top - top)/(unit*art.aspect)];
    }
    const xy = pos => [pos % game.n, Math.floor(pos/game.n)];
    function pieceAt(x,y) {
        let result = -1;
        board.forEach((pos, i) => {
            if (pos < 0) return;
            const [a,b] = xy(pos), {w,h} = game.pieces[i];
            if (x >= a && x < a+w && y >= b-.16 && y < b+h-.16) result = i;
        });
        return result;
    }
    function gateAt(x, y) {
        const n = game.n;
        return game.pieces.findIndex(({side,gate,span}, i) => {
            const across = side % 2 ? y : x;
            const edge = [y,n-x,n-y,x][side];
            return board[i] >= 0 && edge <= .02 && edge >= -.86 && across >= gate && across < gate+span;
        });
    }
    // Use the same world coordinates to draw an arrow and to hit-test it.
    function arrowPosition({ i, dir, distance, to }) {
        const { w, h } = game.pieces[i];
        const [x, y] = center(i, board[i]);
        const d = distance + (dir % 2 ? w : h) / 2 - (to < 0 ? .38 : .5);
        return [x + dx[dir]*d, y + dy[dir]*d];
    }
    function arrowAt(x, y) {
        if (!suggested && (level || selected >= 0)) return;
        for (let i = 0; i < board.length; i++) {
            if (board[i] < 0 || (suggested && i !== suggested.i)) continue;
            const move = suggested || game.move(board, i, game.pieces[i].side);
            if (!move?.distance || (!suggested && move.to >= 0)) continue;
            const [u,v] = arrowPosition(move);
            if (Math.hypot(x-u,y-v) < .44) return move;
        }
    }
    function tap(x, y, i) {
        const arrow = arrowAt(x,y);
        if (arrow) return play(arrow);
        const gate = gateAt(x,y);
        if (gate >= 0) {
            const move = game.move(board, gate, game.pieces[gate].side);
            if (move?.to === -1) play(move);
            else select(gate);
        } else if (i >= 0) {
            select(selected === i ? -1 : i);
        } else if (selected >= 0) {
            const [a,b] = xy(board[selected]), {w,h} = game.pieces[selected];
            const col = Math.floor(x), row = Math.floor(y);
            const dir = col < a ? 3 : col >= a+w ? 1 : row < b ? 0 : 2;
            const d = [b-row,col-a-w+1,row-b-h+1,a-col][dir];
            const move = game.move(board, selected, dir, d);
            if (move && move.distance === d && (dir % 2 ? row >= b && row < b+h : col >= a && col < a+w)) play(move);
            else select(-1);
        }
    }
    grid.addEventListener('pointerdown', e => {
        if (!api.playing || !e.isPrimary || e.button || drag || pendingWin) return;
        e.preventDefault();
        if (animation) finishAnimation();
        entrance = 0;
        const [x,y] = point(e), i = pieceAt(x,y);
        drag = { x,y,i, id:e.pointerId, dir:-1, offset:0, previous:selected };
        if (i >= 0) select(i);
        grid.setPointerCapture(e.pointerId);
        field.focus({preventScroll:true});
    });
    function track(e) {
        if (!drag || e.pointerId !== drag.id || drag.i < 0) return;
        const [x,y] = point(e), ax = x-drag.x, ay = y-drag.y;
        if (drag.dir < 0 && Math.max(Math.abs(ax),Math.abs(ay)) < .1) return;
        const horizontal = drag.dir < 0 ? Math.abs(ax) > Math.abs(ay) : drag.dir % 2;
        const dir = horizontal ? (ax > 0 ? 1 : 3) : (ay > 0 ? 2 : 0);
        const max = game.move(board,drag.i,dir);
        drag.dir = dir;
        drag.offset = Math.min(Math.abs(horizontal ? ax : ay), max ? max.distance + (max.to === -1 ? .26 : 0) : 0);
        dirty = true;
    }
    grid.addEventListener('pointermove', e => {
        if (drag) track(e);
        else if (e.pointerType === 'mouse') {
            const [x,y] = point(e);
            grid.style.cursor = pieceAt(x,y) >= 0 ? 'grab' : (gateAt(x,y) >= 0 || arrowAt(x,y)) ? 'pointer' : '';
        }
    });
    grid.addEventListener('pointerup', e => {
        if (!drag || e.pointerId !== drag.id) return;
        track(e);
        const { x, y, i, dir, offset, previous } = drag;
        drag = null;
        if (dir < 0) {
            selected = previous;
            tap(x,y,i);
        } else if (offset >= .19) {
            play(game.move(board,i,dir,Math.max(1,Math.round(offset))),offset);
        } else if (!offset) {
            tip.textContent = 'Blocked! Try another direction';
        }
        dirty = true;
    });
    function release() { drag = null; dirty = true; }
    grid.addEventListener('lostpointercapture', release);
    grid.addEventListener('pointercancel', release);
    function keydown(e) {
        if (e.key === 'Escape' && !overlay.hidden && find('.ce-close')) {
            e.preventDefault();
            find('.ce-close').click();
            return;
        }
        if (!overlay.hidden || pendingWin || drag) return;
        const dir = ['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].indexOf(e.key);
        if (e.code === 'KeyZ') undo();
        else if (e.code === 'KeyH') hint();
        else if ((e.code === 'Space' && e.target === field) || (dir >= 0 && selected < 0)) {
            for (let j = 1; j <= board.length; j++) {
                const i = (selected+j) % board.length;
                if (board[i] >= 0) { select(i); break; }
            }
        } else if (dir >= 0) play(game.move(board,selected,dir,e.shiftKey ? game.n : 1));
        else return;
        e.preventDefault();
    }

    function center(i, cell) {
        const p = game.pieces[i], [x,y] = xy(cell);
        return [x+p.w/2,y+p.h/2];
    }
    function burst({i,from,dir,distance}) {
        const [x,y] = center(i,from);
        const p = game.pieces[i];
        const d = distance + (dir % 2 ? p.w : p.h) / 2;
        for (let k = 0; k < 17; k++) {
            const angle = Math.random()*Math.PI*2, speed = .04+Math.random()*.074;
            particles.push({ x:x+dx[dir]*d,y:y+dy[dir]*d,z:.25,vx:Math.cos(angle)*speed,
                vy:Math.sin(angle)*speed,vz:.045+Math.random()*.13,
                color:k%3 ? art.colors[i] : '#fffaba', life:25, spin:angle });
        }
    }
    function update() {
        frame++;
        if (entrance) { entrance--; dirty = true; }
        if (animation) {
            dirty = true;
            if (++animation.t >= animation.duration) finishAnimation();
        }
        if (particles.length) {
            particles = particles.filter(p => --p.life > 0);
            for (const p of particles) {
                p.z += p.vz;
                p.x += p.vx;
                p.y += p.vy;
                p.vz -= .015;
                p.spin += .35;
            }
            dirty = true;
        }
        if (!api.reduced && (suggested || frame % 37 === 0 || frame % 37 === 6)) dirty = true;
    }
    function pathDots(i, dir, move) {
        const {w,h} = game.pieces[i];
        const [x,y] = center(i,board[i]);
        const half = (dir % 2 ? w : h) / 2;
        const d = move.distance + half - .5;
        const pulse = api.reduced ? 0 : Math.sin(frame/9);
        const arrow = suggested || (level === 0 && selected < 0);
        for (let t = half+.5; t <= d+.01; t++) {
            art.oval(x+dx[dir]*t,y+dy[dir]*t,.089,.089,'#ffffffca');
        }
        if (!arrow || (move.to === -1 && !move.distance)) return;
        const [a,b] = arrowPosition(move);
        const color = art.colors[i];
        art.line([[x,y],[a,b]],.14,'#ffffffdc');
        art.line([[x,y],[a,b]],.069,color);
        const radius = suggested ? .26+pulse*.024 : .207;
        art.oval(a,b,radius,radius,'white');
        art.oval(a,b,radius-.04,radius-.04,color);
        art.line([[-.06,-.084],[.039,0],[-.06,.084]].map(([u,v]) =>
            [a+dx[dir]*u-dy[dir]*v,b+dy[dir]*u+dx[dir]*v]),.053,'white');
    }
    function draw({ctx}) {
        if (!game || !dirty || !unit) return;
        dirty = false;
        ctx.setTransform(ctx.canvas.width/root.clientWidth,0,0,ctx.canvas.height/root.clientHeight,0,0);
        ctx.clearRect(0,0,root.clientWidth,root.clientHeight);
        art.begin(ctx,left,top,unit);
        art.board(game,board,selected);
        if (suggested) pathDots(selected,suggested.dir,suggested);
        else if (selected >= 0 && !drag) {
            for (let d=0;d<4;d++) {
                const move = game.move(board,selected,d);
                if (move) pathDots(selected,d,move);
            }
        } else if (!level && !animation && !drag && selected < 0) {
            game.pieces.forEach((p,i) => {
                if (board[i] < 0) return;
                const move = game.move(board,i,p.side);
                if (move?.to === -1) pathDots(i,p.side,move);
            });
        }
        const order = game.pieces.map((_,i) => i).sort((a,b) => board[a]-board[b]);
        for (const i of order) {
            const anim = animation?.i === i ? animation : null;
            if (board[i] < 0 && !anim) continue;
            const { w,h } = game.pieces[i];
            let [x,y] = xy(anim ? anim.from : board[i]);
            let lift = 0, scale = 1;
            if (entrance) {
                const t = Math.max(0, Math.min(1,(26-entrance-i*1.3)/15));
                lift = Math.pow(1-t,3)*1.5;
                scale = 1 - Math.pow(1-t,3) + Math.sin(Math.PI*t)*.075;
            }
            if (anim) {
                const {dir,distance,to,offset} = anim;
                let t = anim.t / anim.duration;
                if (anim.undo) t = 1-t;
                const out = to === -1, size = dir%2 ? w : h;
                const end = distance + (out ? size*.5+.29 : 0);
                const d = offset+(end-offset)*(1-Math.pow(1-t,out?2:3));
                x += dx[dir]*d;
                y += dy[dir]*d;
                lift = out ? Math.sin(t*Math.PI)*.38 : (1-t)*.18;
                if (out) scale = 1-Math.pow(t,2.8);
            } else if (drag?.i === i) {
                lift = .19;
                if (drag.dir >= 0) {
                    x += dx[drag.dir]*drag.offset;
                    y += dy[drag.dir]*drag.offset;
                }
            } else if (suggested?.i === i && !api.reduced) lift = .11+.08*Math.sin(frame/9);
            if (scale < .005) continue;
            ctx.save();
            ctx.translate(x+w/2,y+h/2);
            ctx.scale(scale,scale);
            const blink = !api.reduced && frame%37 < 6 && Math.floor(frame/37)%board.length === i;
            art.block(i,-w/2,-h/2,w,h,lift,selected === i,blink,anim?.to === -1);
            ctx.restore();
        }
        for (const p of particles) {
            ctx.save();
            ctx.translate(p.x,p.y-p.z*.48);
            ctx.rotate(p.spin);
            ctx.globalAlpha = Math.min(1,p.life*.125);
            art.box(-.055,-.039,.11,.078,.023,p.color);
            ctx.restore();
        }
        ctx.restore();
    }
    return {
        key: 'colorEscapeHigh', minWidth: 1, height: 1, autoStart: true,
        description: '50 sliding puzzles', start: 'Play', hint: 'Drag blocks to matching gates. Space selects a block and arrows move it.',
        icon: '', reset() { start(level,resume); resume = null; },
        pauseSummary: () => 'Level ' + (level+1) + ' of ' + count + '  ·  ' + history.length + ' moves',
        draw, update, resize, release, keydown
    };
};
