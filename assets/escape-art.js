// Software 3D renderer. The camera is orthographic, tilted toward the front
// edge. Cache lit surfaces since the pieces translate but never rotate.
document.getElementById('escape').createArt = () => {
    const tilt = .48, aspect = 1 / Math.hypot(1, tilt);
    const colors = ['#ff455d', '#249bff', '#ffbf25', '#23d583', '#ac65ff', '#ff782e', '#0aced4', '#fb52bf'];
    const marks = ['M0 -1 .3 -.34 1 -.3 .47 .2 .62 .95 0 .58 -.62 .95 -.47 .2 -1 -.3 -.3 -.34Z',
        'M0 -1 1 0 0 1 -1 0Z', 'M0 -1A1 1 0 1 1 0 1A1 1 0 1 1 0 -1',
        'M0 -1 1 .8 -1 .8Z', 'M0 1C-2 -1 0 -1.2 0 -.45C0 -1.2 2 -1 0 1',
        'M-.32 -1H.32V-.32H1V.32H.32V1H-.32V.32H-1V-.32H-.32Z',
        'M-1 0 -.5 -.9H.5L1 0 .5 .9H-.5Z', 'M-1 -1H1V1H-1Z'].map(d => new Path2D(d));
    const cache = new Map();
    let ctx;

    function box(x, y, w, h, r, fill, line, lw) {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (line) { ctx.strokeStyle = line; ctx.lineWidth = lw; ctx.stroke(); }
    }
    function oval(x, y, w, h, fill) {
        ctx.beginPath();
        ctx.ellipse(x, y, w, h, 0, 0, 2 * Math.PI);
        ctx.fillStyle = fill;
        ctx.fill();
    }
    function line(points, width, stroke) {
        ctx.beginPath();
        for (const p of points) ctx.lineTo(...p);
        ctx.lineWidth = width;
        ctx.strokeStyle = stroke;
        ctx.stroke();
    }
    function mark(i, x, y, radius, fill) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(radius, radius);
        ctx.fillStyle = fill;
        ctx.fill(marks[i]);
        ctx.restore();
    }

    // Intersect a view ray with a rounded cuboid. Each horizontal slice
    // has a smaller corner radius near the upper and lower bevels.
    function renderSolid(w, h, height, radius, color) {
        const canvas = document.createElement('canvas');
        const density = 150;
        const width = canvas.width = Math.ceil(w * density);
        const length = canvas.height = Math.ceil((h + height * tilt) * density);
        const c = canvas.getContext('2d');
        const pixels = c.createImageData(width, length);
        const data = pixels.data;
        const base = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
        const bevel = Math.min(height * .4, radius * .66);
        const cap = height - bevel;
        for (let v = 0; v < length; v++) {
            const y = (v + .5) / density - height * tilt - h / 2;
            for (let u = 0; u < width; u++) {
                const x = (u + .5) / density - w / 2;
                const ax = Math.max(0, Math.abs(x) - w / 2 + radius);
                const ax2 = ax * ax;
                let ay, py, depth, z, distance;
                let high = height, low = 0, hit = false;
                // Most rays hit the flat top immediately. Refine the first
                // crossing on the curved shoulder and the vertical sides.
                for (let j = 0; j <= 24; j++) {
                    z = hit ? (low + high) / 2 : height * (1 - j / 16);
                    if (z < 0) break;
                    py = y + z * tilt;
                    ay = Math.max(0, Math.abs(py) - h / 2 + radius);
                    distance = Math.sqrt(ax2 + ay * ay);
                    depth = Math.max(0, z - cap, bevel - z);
                    const d = Math.max(0, distance - radius + bevel);
                    if (d * d + depth * depth <= bevel * bevel + 1e-8) {
                        low = z;
                        hit = true;
                        if (!j) break;
                    } else high = z;
                    if (hit && high - low < .0004) break;
                }
                if (!hit) continue;
                const nz = Math.min(1, depth / bevel) * (z < bevel ? -1 : 1);
                const normal = Math.sqrt(1 - nz * nz) / (distance || 1);
                const nx = ax * normal * Math.sign(x), ny = ay * normal * Math.sign(py);
                const key = -.48 * nx - .48 * ny + .73 * nz;
                const gloss = Math.pow(Math.max(0, -.36 * nx - .20 * ny + .911 * nz), 42);
                const rim = Math.pow(Math.max(0, .6 * nx + .3 * ny + .74 * nz), 16);
                const fade = py / h * .12 + x / w * .06;
                const light = .72 + .18 * key + .15 * nz - fade;
                const shine = Math.min(.94, gloss * .9 + rim * .43 + Math.max(0, -fade) * 1.75);
                const p = (v * width + u) * 4;
                for (let k = 0; k < 3; k++) {
                    const ambient = k === 2 ? 24 * (1 - nz) : 0;
                    data[p + k] = (base[k] * light + ambient) * (1 - shine) + 255 * shine;
                }
                data[p + 3] = 255;
            }
        }
        c.putImageData(pixels, 0, 0);
        return canvas;
    }

    function solid(x, y, w, h, height, radius, color) {
        const key = [w, h, height, radius, color].join();
        if (!cache.has(key)) cache.set(key, renderSolid(w, h, height, radius, color));
        ctx.drawImage(cache.get(key), x, y - height * tilt, w, h + height * tilt);
    }
    function face(x, y, blink, happy) {
        ctx.save();
        ctx.translate(x, y);
        for (const s of [-1, 1]) {
            oval(.235*s, .053, .067, .038, '#ff727c9c');
            if (happy || blink) {
                ctx.beginPath();
                ctx.moveTo(s * .14 - .048, -.015);
                ctx.quadraticCurveTo(s * .14, -.115, s * .14 + .048, -.015);
                ctx.strokeStyle = '#28203e';
                ctx.lineWidth = .038;
                ctx.stroke();
            } else {
                oval(.14*s, -.043, .05, .082, '#241737');
                oval(.14*s - .012, -.079, .018, .024, '#fff');
            }
        }
        ctx.beginPath();
        ctx.moveTo(-.066, .045);
        ctx.quadraticCurveTo(0, happy ? .21 : .131, .066, .045);
        ctx.strokeStyle = '#351935';
        ctx.lineWidth = .034;
        ctx.stroke();
        ctx.restore();
    }
    function shadow(x, y, w, h, r, z) {
        for (let i = 1; i <= 5; i++) {
            const s = i * (.021 + z * .035);
            box(x - s + .034, y - s + .05 + z * .22, w + s*2, h + s*2, r + s, '#0d255723');
        }
    }
    function block(i, x, y, w, h, z, selected, blink, happy) {
        const color = colors[i];
        const depth = .42;
        const top = y - (z + depth) * tilt;
        shadow(x+.09, y+.09, w-.18, h-.18, .18, z);
        if (selected) box(x+.022, top+.022, w-.044, h-.044, .248, '#fff', 'white', .057);
        solid(x+.05, y+.05 - z*tilt, w-.1, h-.1, depth, .21, color);
        const cx = x + w * .5, cy = top + h * .5;
        const long = w > 1, tall = h > 1;
        face(cx + (long ? .18 : 0), cy + (!long ? (tall ? .18 : .11) : .012), blink, happy);
        if (long || tall) {
            const mx = cx - (long ? .37 : 0), my = cy - (long ? 0 : .37);
            mark(i, mx, my+.026, .135, '#16225440');
            mark(i, mx, my, .135, '#ffffffeb');
        } else mark(i, cx, top+.313, .116, '#fff');
        // Small softbox reflections on the lacquer.
        line([[x+.23, top+.167], [x+(w === 1 ? .36 : .53), top+.167]], .047, '#ffffff7a');
    }
    function gate(piece, i, n, active, open) {
        const { side, gate, span } = piece;
        const mid = gate + span / 2;
        const x = [mid, n+.261, mid, -.261][side];
        const y = [-.261, mid, n+.261, mid][side];
        const w = side % 2 ? .53 : span - .018;
        const h = side % 2 ? span - .018 : .53;
        if (open) {
            box(x - w/2, y - h/2, w, h, .11, '#77a3cc');
        } else {
            solid(x - w/2, y - h/2, w, h, .19, .119, colors[i]);
        }
        ctx.save();
        ctx.translate(x, y - (open ? .01 : .085));
        if (open) {
            line([[-.1,0],[-.025,.079],[.117,-.083]],.048,'#c9ebff');
        } else {
            mark(i, 0, 0, .132, 'white');
            ctx.rotate(side * Math.PI / 2);
            for (const s of [-1, 1]) {
                const a = (.32 + (span - 1) * .21) * s;
                line([[a-.078,.04],[a,-.04],[a+.078,.04]], .055, 'white');
            }
        }
        ctx.restore();
        if (active) box(x - w/2, y - h/2 - .06, w, h, .1, null, '#fff', .054);
    }
    function board(game, state, active) {
        const { n, pieces, fixed } = game;
        shadow(-.49, -.26, n+.98, n+1.02, .48, .34);
        box(-.55, -.38, n+1.1, n+1.16, .46, '#4161af');
        box(-.55, -.43, n+1.1, n+1.13, .46, '#6a9bdb');
        box(-.55, -.55, n+1.1, n+1.13, .46, '#9dd1f5');
        box(-.5,-.52,n+1,n+1,.42,'#cceaff');
        box(-.09,-.09,n+.18,n+.18,.18,'#6484b1');
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
            box(x+.012, y+.012, .976, .976, .105, '#84abd5');
            box(x+.012, y+.045, .976, .94, .105, '#abcef0');
            oval(x+.5, y+.503, .039, .039, '#88b1dc');
        }
        // The segmented rim sits above the recessed tray. Gaps are gates.
        for (let s = 0; s < 4; s++) {
            const busy = Array(n).fill(false);
            pieces.forEach(p => { if (p.side === s) busy.fill(true, p.gate, p.gate+p.span); });
            for (let i = 0; i < n;) {
                if (busy[i]) { i++; continue; }
                let j = i+1;
                while (j < n && !busy[j]) j++;
                const d = s === 0 || s === 3 ? -.53 : n+.01;
                if (s % 2) solid(d, i+.008, .52, j-i-.016, .32, .125, '#f4fbff');
                else solid(i+.008, d, j-i-.016, .52, .32, .125, '#f4fbff');
                i = j;
            }
        }
        for (const x of [-.53,n+.01]) for (const y of [-.53,n+.01]) {
            solid(x,y,.52,.52,.32,.19,'#e4f6ff');
            oval(x+.26,y+.12,.086,.088,'#96bbe1');
            oval(x+.26,y+.14,.062,.062,'#f6fdff');
        }
        pieces.forEach((piece, i) => gate(piece, i, n, active === i, state[i] < 0));
        for (const pos of fixed) {
            const x = pos % n, y = Math.floor(pos/n);
            shadow(x+.08,y+.08,.84,.84,.14,0);
            solid(x+.035,y+.035,.93,.93,.34,.15,'#62739b');
            for (const s of [-1, 1]) {
                line([[x+.365,y+.34-.135*s],[x+.635,y+.34+.135*s]], .102, '#384c75');
            }
        }
    }
    function begin(context, left, top, scale) {
        ctx = context;
        ctx.save();
        ctx.translate(left, top);
        ctx.scale(scale, scale * aspect);
        ctx.lineCap = ctx.lineJoin = 'round';
    }
    return { begin, aspect, colors, board, block, line, oval, box, mark, clear: () => cache.clear() };
};
