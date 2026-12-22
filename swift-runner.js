document.getElementById('runner').createGame = api => {
    'use strict';
    const { field, view, stat } = api;
    const obstacles = [], stars = [], sparks = [];
    const playerX = 98;
    let altitude = 0, velocity = 0, duck = false, queued = 0;
    let distance = 0, speed = 0, ground = 0, meters = 0, count = 0;

    const controls = document.createElement('div');
    controls.className = 'game-controls';
    controls.innerHTML = '<button>↓ Hold to slide</button><button>↑ Jump</button>';
    field.after(controls);
    const slide = controls.firstElementChild;
    const jump = controls.lastElementChild;

    function action() {
        if (api.playing) queued = 6;
    }

    function release() {
        duck = false;
    }

    slide.addEventListener('pointerdown', e => {
        if (!api.playing || e.button) return;
        e.preventDefault();
        slide.setPointerCapture(e.pointerId);
        duck = true;
    });
    slide.addEventListener('lostpointercapture', release);
    slide.addEventListener('keydown', e => {
        if (api.playing && ['Space', 'Enter'].includes(e.code)) duck = true;
    });
    slide.addEventListener('keyup', release);
    slide.addEventListener('blur', release);
    jump.addEventListener('pointerdown', e => {
        if (e.button) return;
        e.preventDefault();
        action();
    });
    jump.addEventListener('click', e => { if (!e.detail) action(); });
    field.addEventListener('keyup', e => {
        if (['ArrowDown', 'KeyS'].includes(e.code)) release();
    });
    field.addEventListener('blur', release);

    function runner({ ctx, box, oval, path, gradient }, stride, sliding, flying) {
        const ink = '#17173f';
        const shell = gradient(-62, -22, '#fff', '#eeffff', '#95b0ec');
        const orange = gradient(-40, -13, '#ffcc54', '#ff5521', '#c32f3f');
        const arm = (x, y) => {
            oval(x, y, 6, 6, '#ff8042', ink, 2.6);
            box(x - 4, y - 4, 9, 3, 1.5, '#ffd094');
        };
        function boot(x, y, angle) {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(angle);
            box(-7, -5, 17, 10, 4, '#edf9ff', ink, 2.5);
            box(-6, 1, 16, 4, 2, '#38e8fa', ink, 1.5);
            ctx.restore();
        }
        if (sliding) {
            boot(20, -6, 0);
            box(-21, -17, 37, 14, 6, '#c4dbff', ink, 3);
            ctx.translate(-5, 17);
            ctx.scale(1, .78);
        } else {
            for (const side of [-1, 1]) {
                const phase = side * stride;
                ctx.save();
                ctx.translate(-2, -16);
                ctx.rotate(-phase * 1.05);
                box(-4, 0, 8, 11, 4, '#405087', ink, 2);
                boot(1, 11, phase * .45);
                ctx.restore();
            }
            arm(10 + stride * 8, -22 - Math.abs(stride * 5));
            box(-13, -33, 26, 21, 8, '#b8d7ff', ink, 3);
            box(-3, -28, 14, 13, 5, '#fff');
            box(-2, -24, 10, 4, 2, '#00b6c5');
        }
        // Scarf and helmet.
        ctx.save();
        ctx.translate(-8, -30);
        ctx.rotate(flying ? -.22 : .15 * stride);
        path('M3 0 Q-7 4 -19 -2 Q-27 -6 -39 0 L-33 -7 L-42 -10 Q-29 -16 -16 -11 Q-5 -6 1 -9Z',
            '#ff5433', ink, 2.5);
        path('M-34 -10 Q-28 -13 -17 -9 Q-6 -4 -3 -6 Q-8 -1 -20 -6Z', '#ffae45');
        ctx.restore();
        box(-14, -34, 28, 9, 4, '#ff652c', ink, 2.2);
        if (sliding) ctx.translate(0, 6);
        ctx.rotate(flying ? -.08 : .04);
        box(-19, -61, 42, 34, 15, shell, ink, 3);
        box(-10, -54, 34, 22, 10, gradient(-54, -32, '#394977', '#121231'), ink, 2);
        for (const x of [0, 14]) {
            box(x, -48, 4, 10, 2, '#56fbf6');
            box(x, -48, 4, 4, 2, '#dbfffc');
        }
        path('M-12 -54 Q-8 -59 6 -58', null, 'white', 3);
        oval(-16, -42, 8, 9, orange, ink, 2.5);
        oval(-16, -42, 4, 5, '#fff4bd');
        oval(-16, -42, 2, 3, '#ff632c');
        if (!sliding) arm(-9 - stride * 9, -19 - Math.abs(stride * 4));
    }

    function hero(pen) {
        const { ctx, path, sparkle } = pen;
        sparkle(66, -31, 10, '#ffe779');
        sparkle(80, 4, 5, 'white');
        sparkle(-44, -48, 8, '#fff8bc');
        path('M-76 27h23M-59 38h15M-77 49h40', null, '#a1faff', 4);
        ctx.translate(22, 62);
        ctx.rotate(-.1);
        ctx.scale(2.04, 2.04);
        runner(pen, 1, false, true);
    }

    // Two repeating skylines. Window placement is deterministic across frames.
    function city({ ctx, box, gradient, oval, glow, sparkle }) {
        const { w, h } = view;
        const offset = api.reduced ? 0 : distance;
        ctx.fillStyle = gradient(0, ground, '#181343', '#633fa9', '#f2649a', '#ffb975');
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 63; i++) {
            const x = (i * 173 + 23) % w, y = (i * 43) % (ground * .56);
            if (i % 8 === 0) sparkle(x, y, 3.5, '#fffdd8');
            else oval(x, y, 1, 1, '#fff9');
        }
        const cx = w * .73, cy = ground * .57, r = Math.min(84, ground * .24);
        glow(cx, cy, r * 2, '#ff794899');
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = gradient(cy - r, cy + r, '#fff69e', '#ffa04c', '#ff5266');
        ctx.fillRect(cx - r, cy - r, 2 * r, r);
        for (let i = 0; i < 8; i++) {
            ctx.fillRect(cx - r, cy + r * i / 8 + 1, 2 * r, r / 8 - i - 1);
        }
        ctx.restore();
        for (let i = 0; i < 10; i++) {
            const x = (i * 119 - offset * .08 % (w + 180) + w + 180) % (w + 180) - 90;
            box(x, ground * (.28 + (i * 7 % 33) / 100), 75 + i * 8, 3 + i % 4, 3, '#ffabc64a');
        }
        for (let layer = 0; layer < 2; layer++) {
            const size = layer ? 64 : 39;
            const shift = (offset * (layer ? .29 : .13)) % (size * 16);
            const blocks = layer ? '#242052' : '#583683';
            const paint = gradient(ground * .48, ground, blocks, layer ? '#141538' : '#a853a4');
            for (let i = 0; i * size - shift < w; i++) {
                const x = Math.floor(i * size - shift);
                const n = (i % 16) * 31 + layer * 5;
                const y = Math.round(ground * (.81 - n % 13 * .024 + layer * .078));
                const wide = size - n % 7;
                ctx.fillStyle = paint;
                ctx.fillRect(x, y, wide, ground - y);
                ctx.fillRect(x + 6, y - 8, wide * .51, 9);
                ctx.fillStyle = '#19114b56';
                ctx.fillRect(x, y, wide * .23, ground - y);
                const light = n % 3 ? '#fe80c5' : '#94e5ff';
                if (n % 4 === 0) {
                    ctx.fillRect(x + 11, y - 36, 2, 30);
                    oval(x + 12, y - 36, 2.3, 2.3, light);
                    glow(x + 12, y - 36, 9, light);
                }
                ctx.fillStyle = layer ? light + '88' : '#ffb9d149';
                for (let row = 0; y + row * 10 < ground - 12; row++) {
                    for (let col = 0; col < 3; col++) {
                        if ((row * 7 + col * 5 + n) % 11 < 5) {
                            ctx.fillRect(x + wide * .3 + col * size * .19, y + row * 10 + 6, size * .1, 3);
                        }
                    }
                }
            }
        }
        ctx.fillStyle = gradient(ground - 80, ground, '#17123900', '#171239bd');
        ctx.fillRect(0, ground - 80, w, 82);
        ctx.fillStyle = gradient(ground, h, '#594baf', '#292255', '#111334');
        ctx.fillRect(0, ground, w, h - ground);
        ctx.fillStyle = '#1c194b';
        ctx.fillRect(0, ground + 16, w, 6);
        ctx.fillStyle = '#69fafa';
        ctx.fillRect(0, ground, w, 4);
        ctx.fillStyle = '#ac78ea99';
        for (let x = -(offset % 72); x < w + 60; x += 72) {
            ctx.beginPath();
            ctx.moveTo(x, ground + 4);
            ctx.lineTo(x + 4, ground + 4);
            ctx.lineTo(x - 7, ground + 16);
            ctx.lineTo(x - 11, ground + 16);
            ctx.fill();
            ctx.fillRect(x, ground + 25, 48, 3);
        }
    }

    function obstacle({ ctx, box, path, gradient, oval, glow }, { x, drone }) {
        ctx.save();
        ctx.translate(x, ground);
        const red = gradient(drone ? -82 : -48, drone ? -34 : 0, '#ff947e', '#fc315c', '#a21861');
        glow(0, drone ? -53 : -25, 46, '#ff345670');
        if (drone) {
            for (const side of [-1, 1]) {
                box(side * 24 - 3, -76, 6, 22, 3, '#4e3787', '#221744', 2);
                oval(side * 24, -76, 16, 3, '#ffbdce');
                box(side * 24 - 8, -62, 16, 18, 5, red, '#2c1642', 2);
            }
            box(-21, -72, 42, 38, 14, red, '#2b1541', 3);
            box(-16, -65, 32, 18, 9, '#39143b');
            path('M-9 -58L-4 -55M9 -58L4 -55', null, '#ffd08f', 4);
            path('M-7 -42L0 -37L7 -42', null, 'white', 3);
        } else {
            box(-22, -46, 44, 46, 6, red, '#2b1541', 3);
            box(-17, -41, 34, 4, 2, '#ffcb8a');
            box(-17, -32, 34, 25, 5, '#811e50');
            path('M-9 -16L0 -25L9 -16', null, '#fff1c4', 5);
        }
        ctx.restore();
    }

    function draw(pen) {
        city(pen);
        if (!speed) return;
        const { ctx, glow, oval, path, sparkle } = pen;
        for (const item of obstacles) obstacle(pen, item);
        for (const star of stars) {
            ctx.save();
            ctx.translate(star.x, ground - star.height);
            glow(0, 0, 22, '#ffdc5680');
            path('M0 -13L4 -5L13 -4L7 3L8 12L0 8L-8 12L-7 3L-13 -4L-4 -5Z', '#ffca30', '#fff2ab', 2.5);
            path('M0 -10L2 -3L-8 -3L-3 -4Z', '#fffcdb');
            ctx.restore();
        }
        for (const s of sparks) sparkle(s.x, ground - s.height, s.life * .35, '#fff17c');
        const sliding = duck && !altitude;
        const stride = altitude ? .98 : Math.sin(distance * .066);
        oval(playerX, ground + 5, 25 - altitude / 10, 5, '#120b3ca8');
        ctx.save();
        ctx.translate(playerX, ground - altitude);
        runner(pen, stride, sliding, altitude > 0);
        ctx.restore();
    }

    function spawn(x) {
        const drone = count === 1 || (count > 2 && Math.random() < .35);
        count++;
        obstacles.push({ x, drone });
        // Trace a safe path over crates or under drones.
        for (let i = -1; i <= 1; i++) {
            stars.push({ x: x + i * 47, height: drone ? 15 : 144 - i * i * 22 });
        }
    }

    function reset() {
        obstacles.length = stars.length = sparks.length = 0;
        altitude = velocity = distance = count = queued = meters = 0;
        duck = false;
        speed = 4.4;
        stat.textContent = '0 m';
        spawn(Math.min(view.w - 54, 570));
    }

    function update() {
        if (queued > 0 && !altitude) {
            velocity = 11.6;
            queued = 0;
        }
        if (queued) queued--;
        velocity -= duck ? 1.1 : .54;
        altitude = Math.max(0, altitude + velocity);
        if (!altitude) velocity = 0;
        speed = Math.min(7.8, 4.4 + distance / 7200);
        distance += speed;
        const m = Math.floor(distance / 24);
        if (meters !== m) stat.textContent = (meters = m) + ' m';
        const height = duck && !altitude ? 26 : 56;
        for (const item of obstacles) {
            item.x -= speed;
            const diff = item.x - playerX;
            const range = item.drone ? 40 : 34;
            const hit = item.drone ? altitude < 72 && altitude + height > 36 : altitude < 44;
            if (Math.abs(diff) < range && hit) {
                api.end('Run over', meters + ' m  ·  ' + (item.drone ? 'Slide under drones' : 'Jump over crates'));
                return;
            }
            if (diff < -range && !item.passed) {
                item.passed = true;
                api.add(1);
            }
        }
        if (obstacles[0].x < -50) obstacles.shift();
        const last = obstacles.at(-1);
        if (last.x < view.w) spawn(last.x + speed * (74 + Math.random() * 22));
        for (let i = stars.length - 1; i >= 0; i--) {
            const star = stars[i];
            star.x -= speed;
            if (star.x < -16) stars.splice(i, 1);
            else if (Math.abs(star.x - playerX) < 26 &&
                star.height > altitude - 9 && star.height < altitude + height + 9) {
                api.add(1);
                stars.splice(i, 1);
                if (!api.reduced) {
                    for (let j = -1; j <= 1; j++) sparks.push({ ...star, life: 18, dx: j * 1.8 });
                }
            }
        }
        for (const s of sparks) {
            s.x += s.dx;
            s.height += (s.life-- - 5) * .25;
        }
        while (sparks[0]?.life <= 0) sparks.shift();
    }

    return {
        height: 460, minWidth: 514, key: 'swiftRunnerHigh',
        description: 'Jump over crates. Slide under drones.',
        hint: matchMedia('(any-pointer: coarse)').matches ? 'Tap to jump. Hold ↓ to slide.' : 'Space or ↑ to jump. Hold ↓ to slide.',
        start: 'Start run', hero, reset, update, draw, release, action,
        keydown(e) {
            if (['ArrowDown', 'KeyS'].includes(e.code)) {
                e.preventDefault();
                duck = true;
            }
        },
        resize(next) { ground = next.h - Math.max(88, 68 * next.h / field.clientHeight); }
    };
};
