// Loaded on the first game launch. A window owns its controls, clock and canvas.
(() => {
    'use strict';

    function painter(canvas) {
        const ctx = canvas.getContext('2d');
        const paths = new Map();
        function paint(fill, stroke, width, shape) {
            if (fill) {
                ctx.fillStyle = fill;
                ctx.fill(shape);
            }
            if (stroke) {
                ctx.lineWidth = width;
                ctx.strokeStyle = stroke;
                ctx.stroke(shape);
            }
        }
        function path(d, fill, stroke, width = 1) {
            if (!paths.has(d)) paths.set(d, new Path2D(d));
            paint(fill, stroke, width, paths.get(d));
        }
        function box(x, y, w, h, r, fill, stroke, width = 1) {
            const rect = new Path2D();
            rect.roundRect(x, y, w, h, r);
            paint(fill, stroke, width, rect);
        }
        function oval(x, y, rx, ry, fill, stroke, width = 1) {
            const ellipse = new Path2D();
            ellipse.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
            paint(fill, stroke, width, ellipse);
        }
        function gradient(top, bottom, ...colors) {
            const g = ctx.createLinearGradient(0, top, 0, bottom);
            colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
            return g;
        }
        function glow(x, y, r, color) {
            const light = ctx.createRadialGradient(x, y, 0, x, y, r);
            light.addColorStop(0, color);
            light.addColorStop(1, color.slice(0, 7) + '00');
            ctx.fillStyle = light;
            ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
        }
        function sparkle(x, y, r, fill) {
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(r, r);
            path('M0 -1 Q.1 -.1 .8 0 Q.1 .1 0 1 Q-.1 .1 -.8 0 Q-.1 -.1 0 -1', fill);
            ctx.restore();
        }
        return { ctx, path, box, oval, gradient, glow, sparkle };
    }

    window.mountArcade = win => {
        const root = document.createElement('div');
        root.className = 'game-container';
        root.innerHTML = `
            <canvas class="scene" aria-hidden="true"></canvas>
            <div class="playfield" tabindex="-1"></div>
            <div class="game-hud">
                <span class="game-score" aria-live="polite">Score <b>0</b></span>
                <span class="game-stat"></span>
                <span class="game-best">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd"
                        d="M5 2h14v2h4v3q0 6-7 7-1 1-3 1v4h4v3H7v-3h4v-4q-2 0-3-1Q1 13 1 7V4h4Zm0 4H3q0 5 3.5 5Q5 9 5 6Zm14 0h2q0 5-3.5 5Q19 9 19 6Z"/></svg>
                    Best <b>0</b>
                </span>
                <button class="game-pause" aria-label="Pause" title="Pause (P)" aria-keyshortcuts="P"></button>
            </div>
            <div class="game-menu">
                <div class="game-hero" aria-hidden="true"></div>
                <h3></h3>
                <p class="game-summary" role="status"></p>
                <button class="game-play"></button>
                <p class="game-hint"></p>
            </div>`;
        const find = selector => root.querySelector(selector);
        const canvas = find('.scene');
        const field = find('.playfield');
        const pauseButton = find('.game-pause');
        const menu = find('.game-menu');
        const play = find('.game-play');
        const scoreNode = find('.game-score b');
        const stat = find('.game-stat');
        const bestNode = find('.game-best b');
        const brush = painter(canvas);
        const view = { w: 0, h: 0 };
        let score = 0, best = 0;
        let active = false, mode = 'start';
        let frame, lastTime, elapsed;
        let lastEnd = -Infinity;
        const game = win.createGame({
            get score() { return score; },
            get best() { return best; },
            get mode() { return mode; },
            field, view, stat,
            get playing() { return mode === 'playing'; },
            get reduced() { return document.documentElement.dataset.motion === 'reduce'; },
            add(points) {
                score += points;
                scoreNode.textContent = score;
                return score;
            },
            // A failed level can be retried without ending the run or saving a best.
            failLevel(title, summary, hint) {
                lastEnd = performance.now();
                showMenu('failed', title, summary, 'Restart level', hint);
            },
            end(title, note) {
                if (score > best) {
                    best = score;
                    bestNode.textContent = best;
                    try { localStorage.setItem(game.key, String(best)); } catch { /* Session only. */ }
                    note = [note, 'New best!'].filter(Boolean).join('  ·  ');
                }
                lastEnd = performance.now();
                showMenu('dead', title, 'Score ' + score + (note ? '  ·  ' + note : ''), 'Play again');
            }
        });
        try { best = Number(localStorage.getItem(game.key)) || 0; } catch { /* Private browsing. */ }
        bestNode.textContent = best;
        field.setAttribute('role', game.action ? 'button' : 'group');
        field.setAttribute('aria-label', game.hint);
        if (game.action) field.tabIndex = 0;
        if (game.hero) {
            const hero = document.createElement('canvas');
            hero.width = 480;
            hero.height = 336;
            const pen = painter(hero);
            pen.ctx.scale(2.4, 2.4);
            pen.ctx.translate(100, 70);
            pen.ctx.lineJoin = pen.ctx.lineCap = 'round';
            game.hero(pen);
            find('.game-hero').append(hero);
        } else {
            find('.game-hero').innerHTML = game.icon;
        }
        let restart;
        if (game.restartLevel) {
            restart = document.createElement('button');
            restart.className = 'game-restart';
            restart.textContent = 'Restart level';
            restart.onclick = () => begin(true);
            play.after(restart);
        }

        function focus() {
            if (active) (menu.hidden ? field : play).focus({ preventScroll: true });
        }

        function showMenu(state, title, summary, action, hint = game.hint) {
            mode = root.dataset.mode = state;
            cancelAnimationFrame(frame);
            game.release?.();
            field.inert = pauseButton.hidden = true;
            find('h3').textContent = title;
            find('.game-summary').textContent = summary;
            find('.game-hint').textContent = hint;
            play.textContent = action;
            if (restart) restart.hidden = state !== 'paused';
            menu.hidden = false;
            focus();
        }

        function pauseRound() {
            if (mode === 'playing') showMenu('paused', 'Paused', game.pauseSummary?.() ?? 'Score ' + score, 'Resume');
        }

        function draw() {
            game.draw(brush);
        }

        function resize() {
            const { clientWidth: width, clientHeight: height } = root;
            if (!width || !height) return;
            const scale = Math.min(width / game.minWidth, height / game.height);
            const ratio = Math.min(2, devicePixelRatio, 2560 / Math.max(width, height));
            canvas.width = Math.round(width * ratio);
            canvas.height = Math.round(height * ratio);
            const next = { w: width / scale, h: height / scale };
            game.resize?.(next);
            Object.assign(view, next);
            brush.ctx.setTransform(canvas.width / view.w, 0, 0, canvas.height / view.h, 0, 0);
            brush.ctx.lineJoin = brush.ctx.lineCap = 'round';
            draw();
        }

        // Keep simulation speed independent of display refresh rate. Don't
        // replay seconds of missed inputs after a long main-thread stall.
        const step = 1000 / 60;
        function tick(now) {
            const delta = Math.max(0, now - lastTime);
            elapsed += game.staticScene ? delta : Math.min(100, delta);
            lastTime = now;
            const changed = elapsed >= step;
            while (elapsed >= step && mode === 'playing') {
                game.update();
                elapsed -= step;
            }
            if (changed && !game.staticScene) draw();
            if (mode === 'playing') frame = requestAnimationFrame(tick);
        }

        function begin(retry = false) {
            if (!active || mode === 'playing' || performance.now() - lastEnd < 260) return;
            if (!view.w) resize();
            if (mode === 'failed' || retry) {
                game.restartLevel();
            } else if (mode !== 'paused') {
                scoreNode.textContent = score = 0;
                game.reset();
            }
            mode = root.dataset.mode = 'playing';
            menu.hidden = true;
            field.inert = pauseButton.hidden = false;
            focus();
            draw();
            elapsed = 0;
            lastTime = performance.now();
            frame = requestAnimationFrame(tick);
        }

        play.addEventListener('click', () => begin());
        pauseButton.addEventListener('click', pauseRound);
        if (game.action) {
            menu.addEventListener('click', e => { if (!play.contains(e.target)) begin(); });
            field.addEventListener('pointerdown', e => {
                if (e.button || !e.isPrimary || e.target !== field || !active) return;
                e.preventDefault();
                focus();
                game.action();
            });
            field.addEventListener('click', e => {
                if (!e.detail && e.target === field && active) game.action();
            });
        }
        root.addEventListener('keydown', e => {
            if (!active || e.metaKey || e.altKey || e.ctrlKey || e.isComposing) return;
            if (e.code === 'KeyP') {
                e.preventDefault();
                if (e.repeat) return;
                if (mode === 'paused') begin();
                else pauseRound();
            } else if (game.action && ['Space', 'Enter', 'ArrowUp', 'KeyW'].includes(e.code) &&
                (e.target === field || e.target === play)) {
                e.preventDefault();
                if (e.repeat) return;
                if (menu.hidden) game.action();
                else begin();
            } else if (menu.hidden && !e.repeat) game.keydown?.(e);
        });
        const observer = new ResizeObserver(resize);
        showMenu('start', win.getAttribute('aria-label'), game.description, game.start);
        win.append(root);
        observer.observe(root);
        if (game.snapshot) window[game.snapshot.name] = game.snapshot;
        return {
            pause() {
                active = false;
                pauseRound();
            },
            resume() {
                active = true;
                if (game.autoStart && mode === 'start') begin();
                focus();
            },
            stop() {
                active = false;
                cancelAnimationFrame(frame);
                observer.disconnect();
                game.stop?.();
                if (game.snapshot) delete window[game.snapshot.name];
                root.remove();
            }
        };
    };
})();
