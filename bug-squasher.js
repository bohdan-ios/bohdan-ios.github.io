document.getElementById('bugs').createGame = api => {
    'use strict';
    const { field, view, stat } = api;
    field.id = 'bsGameArea';
    const beetle = `<svg viewBox="0 0 144 108" aria-hidden="true">
        <g stroke="#210f3f" stroke-width="7" stroke-linecap="round" fill="none">
            <path d="M43 45L25 39L19 28M42 59L21 60L13 67M45 74L32 82L30 92
                M101 45L119 39L125 28M102 59L123 60L131 67M99 74L112 82L114 92"/>
            <path d="M58 29Q54 15 42 12M86 29Q90 15 102 12" stroke-width="5"/>
            <circle cx="42" cy="12" r="5" fill="#ffac75"/><circle cx="102" cy="12" r="5" fill="#ffac75"/>
        </g>
        <ellipse cx="72" cy="59" rx="44" ry="45" fill="#210f3f"/>
        <path d="M72 50Q77 72 68 99C23 97 18 45 51 29H93C126 45 121 97 76 99Z" fill="#bd164e"/>
        <path d="M72 50Q66 71 67 91C35 92 22 48 53 29H91C122 48 109 92 77 91Z" fill="#ff3653"/>
        <path d="M34 61Q31 37 56 26H88Q113 37 110 61Q102 45 72 57Q42 45 34 61" fill="#ff8859"/>
        <g fill="#301238">
            <circle cx="46" cy="61" r="7"/><circle cx="98" cy="61" r="7"/>
            <circle cx="57" cy="80" r="6"/><circle cx="87" cy="80" r="6"/>
        </g>
        <path d="M39 50L42 44M105 50L102 44" stroke="#ffefbf" stroke-width="4" stroke-linecap="round"/>
        <rect x="42" y="14" width="60" height="41" rx="20" fill="#230f3c"/>
        <path d="M47 33Q50 15 73 17Q93 16 97 33Q74 24 47 33" fill="#664189"/>
        <g fill="#fff"><ellipse cx="60" cy="35" rx="8" ry="10"/><ellipse cx="84" cy="35" rx="8" ry="10"/></g>
        <g fill="#25133e"><ellipse cx="62" cy="37" rx="4.5" ry="6"/><ellipse cx="82" cy="37" rx="4.5" ry="6"/></g>
        <g fill="#fff"><circle cx="63" cy="35" r="2"/><circle cx="83" cy="35" r="2"/></g>
        <path d="M68 45Q72 50 76 45" fill="none" stroke="#ffca9f" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`;
    const butterfly = `<svg viewBox="0 0 144 108" aria-hidden="true">
        <path d="M72 52Q46 5 12 11Q3 51 38 59C0 96 53 122 72 70C91 122 144 96 106 59Q141 51 132 11Q98 5 72 52"
            stroke="#131335" stroke-width="8" stroke-linejoin="round" fill="#17babc"/>
        <path d="M64 54Q44 23 21 21Q20 48 64 54M80 54Q100 23 123 21Q124 48 80 54M64 64Q36 62 37 85Q54 91 64 64M80 64Q108 62 107 85Q90 91 80 64" fill="#95ffdf"/>
        <path d="M72 45Q70 21 58 15M72 45Q74 21 86 15" fill="none" stroke="#6ffff6" stroke-width="4" stroke-linecap="round"/>
        <ellipse cx="72" cy="60" rx="9" ry="28" fill="#151234"/>
        <circle cx="72" cy="39" r="12" fill="#151234"/>
        <path d="M68 37v4M76 37v4" stroke="white" stroke-width="4" stroke-linecap="round"/>
    </svg>`;

    // Routes enter from each edge, leaving the centre quiet behind the targets.
    function draw({ ctx, gradient, glow, oval, box }) {
        const { w, h } = view;
        ctx.fillStyle = gradient(0, h, '#1d1447', '#3b1d62', '#161739');
        ctx.fillRect(0, 0, w, h);
        glow(w * .5, h * .32, .53 * w, '#ad52ff99');
        glow(0, h * .86, .48 * w, '#335dff66');
        glow(w, h * .7, .38 * w, '#ff36743d');
        ctx.fillStyle = '#d9b0ff30';
        for (let y = 12; y < h; y += 22) {
            for (let x = 12; x < w; x += 22) ctx.fillRect(x, y, 2, 2);
        }
        for (let side = 0; side < 4; side++) {
            ctx.save();
            ctx.translate(w / 2, h / 2);
            ctx.rotate(side * Math.PI / 2);
            const length = side % 2 ? h : w;
            const depth = side % 2 ? w : h;
            ctx.translate(-length / 2, -depth / 2);
            for (let x = 16; x < length - 24; x += 14) {
                const n = (x * 13 + side * 47) % 101;
                const y = (n % 30) + 8;
                const tip = y + 32 + depth * .12 * (n / 101);
                const color = n < 14 ? '#61ebff' : n > 85 ? '#db77ff' : '#9c72fa66';
                ctx.beginPath();
                ctx.moveTo(x, 0);
                ctx.lineTo(x, y);
                ctx.lineTo(x + 22, y + 22);
                ctx.lineTo(x + 22, tip);
                ctx.lineWidth = 2;
                ctx.strokeStyle = color;
                ctx.stroke();
                oval(x + 22, tip, 4, 4, '#211940', color, 2);
                if (n < 14 || n > 85) glow(x + 22, tip, 15, color);
                if (n % 5 === 1) box(x - 3, 6, 6, 12, 2, '#352d6d', '#775dba');
            }
            ctx.restore();
        }
    }

    const targets = new Map();
    let ticks = 0, next, total;
    const timer = document.createElement('div');
    timer.className = 'bs-progress';
    field.before(timer);

    function reset() {
        targets.clear();
        field.replaceChildren();
        ticks = next = total = 0;
        stat.textContent = '30s';
        timer.style.transform = 'scaleX(1)';
    }

    function spawn() {
        const key = [1, 2, 3, 4, 5].find(n => !targets.has(n));
        if (!key) return;
        const cells = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(cell =>
            ![...targets.values()].some(target => target.cell === cell));
        const cell = cells[Math.floor(Math.random() * cells.length)];
        const feature = total++ > 1 && Math.random() < .22;
        const label = feature ? 'Feature' : ['Nil', 'Crash', 'Leak', 'Error', 'Race'][key - 1];
        const button = document.createElement('button');
        button.className = 'bs-bug' + (feature ? ' bs-feature' : '');
        button.style.gridArea = Math.ceil(cell / 3) + ' / ' + ((cell - 1) % 3 + 1);
        button.dataset.key = key;
        button.setAttribute('aria-keyshortcuts', key);
        button.setAttribute('aria-label', (feature ? 'Butterfly, avoid ' : 'Bug ') + key);
        button.innerHTML = (feature ? butterfly : beetle) +
            '<span><kbd>' + key + '</kbd>' + label + '</span>';
        const target = { cell, button, life: 192 };
        targets.set(key, target);
        field.append(button);
        button.onclick = () => {
            if (!api.playing || button.disabled) return;
            if (document.activeElement === button) field.focus({ preventScroll: true });
            button.disabled = true;
            button.classList.add('bs-squashed');
            button.removeAttribute('data-key');
            api.add(feature ? -3 : 1);
            button.textContent = feature ? '−3' : '+1';
            target.life = 24;
        };
    }

    function update() {
        ticks++;
        if (ticks % 60 === 0) stat.textContent = (30 - ticks / 60) + 's';
        if (ticks % 6 === 0) timer.style.transform = 'scaleX(' + (1 - ticks / 1800) + ')';
        if (ticks >= 1800) {
            field.replaceChildren();
            targets.clear();
            api.end(api.score >= 10 ? 'Build succeeded!' : 'Time’s up!', 'Goal 10');
            return;
        }
        for (const [key, target] of targets) {
            if (--target.life <= 0) {
                if (document.activeElement === target.button) field.focus({ preventScroll: true });
                target.button.remove();
                targets.delete(key);
            }
        }
        if (ticks >= next) {
            spawn();
            next = ticks + Math.round(55 - ticks / 100);
        }
    }

    return {
        height: 540, minWidth: 420, staticScene: true, icon: beetle, key: 'bugSquasherHigh',
        start: 'Build & Run', description: 'Score 10 in 30s. Butterflies cost 3 points.',
        hint: 'Tap a bug or press its number (1–5).',
        reset, update, draw,
        snapshot: function render_game_to_text_bug_squasher() {
            return JSON.stringify({
                mode: ['start', 'dead'].includes(api.mode) ? 'idle' : api.mode,
                score: api.score, timeLeft: 30 - Math.floor(ticks / 60),
                bugsOnScreen: field.querySelectorAll('[data-key]').length
            });
        },
        keydown(e) { targets.get(Number(e.key))?.button.click(); }
    };
};
