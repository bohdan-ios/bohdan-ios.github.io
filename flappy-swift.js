document.getElementById('flappy').createGame = api => {
    'use strict';
    const { view } = api;
    const bird = { x: 0, y: 0, vy: 0 };
    const gates = [];
    const width = 62, radius = 15;
    let distance = 0, ticks = 0, lastFlap = 0, flash = 0;

    function swift({ ctx, path, gradient, oval }, wing) {
        const ink = '#4a2137';
        const orange = gradient(-22, 18, '#ffca44', '#ff7325', '#e53524');
        path('M-9 -9 Q-26 -13 -30 -27 Q-9 -28 2 -8', '#ea4823', ink, 2);
        path('M-11 -4 L-38 -13 Q-35 -3 -27 0 L-36 6 Q-24 11 -9 6Z', '#df3e26', ink, 2);
        path('M-20 -1 Q-12 -17 -17 -21 Q-11 -22 -6 -18 L-8 -24 Q1 -24 6 -18 C23 -14 24 13 7 17 Q-14 22 -20 -1Z', orange, ink, 2);
        path('M-9 7 Q-2 -2 8 1 Q13 3 18 2 C18 18 -4 22 -13 9Z', '#fff1cd');
        path('M14 0 Q19 -5 27 1 L17 7 Q13 6 14 0Z', '#ffbe23', ink, 1.6);
        path('M16 3L23 2', null, ink);
        oval(8, -6, 7.4, 9, '#fff', ink, 1.5);
        oval(10, -5, 4.4, 6.2, '#291b36');
        oval(11, -8, 1.9, 2, 'white');
        oval(1, 2, 3.5, 1.9, '#ff9052');
        ctx.save();
        ctx.translate(-9, 2);
        ctx.rotate(wing);
        path('M5 0 Q-9 1 -25 -16 Q-26 -7 -19 -1 L-23 -2 Q-18 6 -12 6 L-15 8 Q-2 12 5 4Z',
            gradient(-16, 8, '#ffe879', '#ff9121', '#f04a1a'), ink, 1.8);
        path('M-20 -9 Q-10 1 -3 2 Q-14 1 -20 -9', '#ffe293');
        ctx.restore();
    }

    function hero(pen) {
        const { ctx, sparkle, path } = pen;
        sparkle(-75, -38, 10, '#fffed3');
        sparkle(75, 21, 7, 'white');
        sparkle(57, -40, 5, '#fffed3');
        path('M-85 17h27M-70 26h24M-76 36h10', null, '#fff8', 4);
        ctx.translate(9, 5);
        ctx.rotate(-.13);
        ctx.scale(2.36, 2.36);
        swift(pen, .37);
    }

    function sky(pen) {
        const { ctx, gradient, oval, path, glow } = pen;
        const { w, h } = view;
        const drift = api.reduced ? 0 : distance;
        ctx.fillStyle = gradient(0, h * .88, '#266bcb', '#58c5ef', '#ffdfb0', '#f49681');
        ctx.fillRect(0, 0, w, h);
        const sun = w * .78, level = h * .3;
        glow(sun, level, 210, '#ffedadde');
        oval(sun, level, 82, 82, '#ffecba30', '#fff9d04a', 2);
        oval(sun, level, 58, 58, '#ffffcf63');
        oval(sun, level, 48, 48, '#fffad4');
        for (let i = 0; i < 12; i++) {
            const x = ((i * 113 + drift * .016) % (w + 80)) - 40;
            oval(x, (i * 43 % 230) + 25, 18 + i * 3, 1 + i % 3, '#ffffff42');
        }
        for (let i = 0; i < 5; i++) {
            ctx.save();
            ctx.translate(w * .3 - i * 23, level + 10 - Math.sin(i) * 14);
            ctx.scale(1 - i * .11, 1 - i * .11);
            path('M-10 -6Q-3 -5 0 0Q4 -6 12 -6Q4 -3 0 4Q-5 -3 -10 -6', '#395b94');
            ctx.restore();
        }
        // Separate cloud banks wrap just outside the frame.
        for (let i = 0; i < 8; i++) {
            const span = w + 420;
            const x = (i * 233 - drift * (.08 + i * .009)) % span;
            ctx.save();
            ctx.translate((x + span) % span - 210, h * (.32 + (i * 17 % 36) / 100));
            const size = .56 + (i % 4) * .19;
            ctx.scale(size, size);
            path('M-132 0Q-128 -16 -90 -18Q-82 -57 -46 -48C-17 -121 67 -83 65 -39Q101 -47 109 -19Q150 -20 162 0Z',
                gradient(-72, 0, '#ffffea', '#ffe7cc', '#ffbdb4'));
            path('M-119 1Q-101 -11 -80 -7Q-58 -40 -19 -24Q1 -54 45 -40Q35 -44 32 -48Q65 -42 73 -20Q99 -21 108 -6L132 0Z', '#faacaa73');
            oval(-58, 11, 80, 3, '#fff5cf91');
            ctx.restore();
        }
        // Distant crags and a line of firs, each scrolling at its own speed.
        for (let layer = 0; layer < 3; layer++) {
            const base = h * (.8 + layer * .135);
            const offset = drift * (.1 + layer * .12) % 420;
            for (let x = -offset; x < w + 420; x += 420) {
                ctx.save();
                ctx.translate(x, base);
                if (layer === 1) ctx.scale(-1, 1);
                const colors = ['#8583b5', '#455e98', '#213c6c'];
                path('M-2 0L38 -52L57 -50L104 -98L124 -94L171 -140L260 -47L280 -71L322 -79L357 -103L422 0V200H-2Z',
                    gradient(-125, 60, colors[layer], ['#ffc6b2', '#9a9ac8', '#40869c'][layer]));
                path('M171 -140L260 -47L196 -90L199 -75L179 -104L151 -93Z M357 -103L422 0L366 -57L357 -54Z', '#ffdcbd45');
                if (!layer) path('M118 -89L124 -94L171 -140L223 -86L185 -106L181 -94L167 -111L147 -102L151 -112Z', '#fff6e5ce');
                ctx.restore();
            }
        }
        const shift = drift * .48 % 264;
        for (let i = 0; i * 22 - shift < w + 22; i++) {
            ctx.save();
            ctx.translate(i * 22 - shift, h);
            ctx.scale(1.25, 1 + .5 * Math.cos(i * Math.PI / 6) + (i % 3) * .14);
            path('M-22 0L-9 -18L-18 -15L-6 -34L-12 -31L0 -62L12 -31L6 -34L18 -15L9 -18L22 0Z', '#142c51');
            ctx.restore();
        }
    }

    function barrier({ ctx, box, path, oval, gradient }, x, y, bottom) {
        ctx.save();
        ctx.translate(x + width / 2, y);
        if (bottom) ctx.scale(1, -1);
        const h = view.h;
        const outline = '#5c2548';
        box(-25, -h, 50, h - 12, 3, '#d24455', outline, 3);
        box(-21, -h, 8, h - 12, 1, '#ff8371');
        box(12, -h, 11, h - 12, 1, '#a53151');
        box(-26, -46, 52, 12, 2, '#70284a', outline, 2);
        for (let i = -23; i <= 14; i += 12) {
            ctx.save();
            ctx.translate(i, -44);
            path('M0 0H6L10 8H4Z', '#ffbe59');
            ctx.restore();
        }
        box(-31, -34, 62, 33, 7, gradient(-34, 0, '#ff9a72', '#ff4f51', '#c22648'), outline, 3);
        box(-26, -31, 52, 3, 1, '#ffd398');
        box(-25, -7, 50, 3, 1, '#93234a');
        oval(0, -18, 13, 13, '#922344', '#ffad92', 1.5);
        path('M-5 -23L5 -13M-5 -13L5 -23', null, '#fff1cc', 4);
        ctx.restore();
    }

    function draw(pen) {
        sky(pen);
        if (!ticks) return;
        const { ctx, sparkle, oval } = pen;
        for (const gate of gates) {
            barrier(pen, gate.x, gate.center - gate.gap / 2, false);
            barrier(pen, gate.x, gate.center + gate.gap / 2, true);
            if (!gate.passed) {
                oval(gate.x + width / 2, gate.center, 11, 11, '#fff3a37a', '#fffad7', 2);
                sparkle(gate.x + width / 2, gate.center, 8, '#fff');
            }
        }
        if (!api.reduced) {
            for (let i = 1; i < 8; i++) {
                const y = bird.y - bird.vy * i * 1.2 + i * i * .12;
                oval(bird.x - 15 - i * 6, y, 6 - i * .6, 4 - i * .4, '#fff9');
            }
            if (flash > 0) {
                for (let i = 0; i < 8; i++) {
                    sparkle(bird.x + Math.cos(i * .785) * (60 - flash),
                        bird.y + Math.sin(i * .785) * (60 - flash), flash / 3, '#fffd93');
                }
            }
        }
        ctx.save();
        ctx.translate(bird.x, bird.y);
        ctx.rotate(Math.min(.7, bird.vy * .07));
        swift(pen, api.reduced ? 0 : Math.cos((ticks - lastFlap) * .24) * .6 - .17);
        ctx.restore();
    }

    function addGate(x) {
        const gap = Math.max(161, 217 - api.score * 3);
        const previous = gates.at(-1);
        const desired = previous ? previous.center + (Math.random() - .5) * 205 : view.h * .49;
        const margin = gap / 2 + 94;
        gates.push({ x, gap, center: Math.max(margin, Math.min(view.h - margin, desired)), passed: false });
    }

    function flap() {
        bird.vy = -5.4;
        lastFlap = ticks;
    }

    function reset() {
        distance = lastFlap = flash = 0;
        ticks = 1;
        bird.x = Math.min(130, view.w * .24);
        bird.y = view.h * .52;
        gates.length = 0;
        addGate(bird.x + Math.min(view.w * .56, 300));
        flap();
    }

    function update() {
        ticks++;
        const speed = Math.min(3.8, 2.15 + api.score * .07);
        distance += speed;
        flash--;
        bird.vy = Math.min(9, bird.vy + .24);
        bird.y += bird.vy;
        if (bird.y < radius || bird.y > view.h - radius) {
            api.end('Flight over', bird.y < radius ? 'Too high' : 'Too low');
            return;
        }
        for (const gate of gates) {
            gate.x -= speed;
            const dx = Math.max(0, gate.x - bird.x, bird.x - gate.x - width);
            const dy = Math.max(0, gate.gap / 2 - Math.abs(bird.y - gate.center));
            if (dx * dx + dy * dy < radius * radius) {
                api.end('Flight over', 'Clipped a gate');
                return;
            }
            if (!gate.passed && gate.x + width + radius < bird.x) {
                gate.passed = true;
                api.add(1);
                flash = 18;
            }
        }
        if (gates[0].x < -width) gates.shift();
        const last = gates.at(-1);
        if (last.x + 264 <= view.w + 12) addGate(last.x + 264);
    }

    return {
        height: 620, minWidth: 346, key: 'flappySwiftHigh', start: 'Take off',
        description: 'Fly through the gaps between error gates.',
        hint: 'Tap or press Space to flap.',
        hero, reset, action: flap, draw, update,
        snapshot: function render_game_to_text_flappy() {
            return JSON.stringify({
                mode: api.mode, score: api.score, highScore: api.best, bird,
                pipes: gates.map(g => ({ x: g.x, topH: g.center - g.gap / 2, gap: g.gap }))
            });
        },
        resize(next) {
            if (!ticks) return;
            const dx = Math.min(130, next.w * .24) - bird.x;
            bird.x += dx;
            bird.y *= next.h / view.h;
            for (const gate of gates) {
                gate.x += dx;
                gate.center *= next.h / view.h;
            }
        }
    };
};
