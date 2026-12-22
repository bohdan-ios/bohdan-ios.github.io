(() => {
    'use strict';
    const win = document.getElementById('isles');

    // Orthographic orbit camera. Its matrix is also used for the hint marker.
    function camera(yaw, pitch, scale, width, height, x, y) {
        const c = Math.cos(yaw), s = Math.sin(yaw), u = Math.cos(pitch), v = Math.sin(pitch);
        const k = 2 * scale / width, l = 2 * scale / height;
        return new Float32Array([
            c*k, -s*v*l, -s*u/24, 0,
            0,    u*l,   -v/24,   0,
           -s*k, -c*v*l, -c*u/24, 0,
            2*x/width - 1, 1 - 2*y/height, 0, 1
        ]);
    }

    function renderer(canvas) {
        const gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
        if (!gl) return null;
        const program = gl.createProgram();
        function attach(type, code) {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, '#version 300 es\n' + code);
            gl.compileShader(shader);
            gl.attachShader(program, shader);
            gl.deleteShader(shader);
        }
        attach(gl.VERTEX_SHADER, `
            layout(location=0) in vec3 pos;
            layout(location=1) in vec3 color;
            uniform mat4 camera;
            out vec3 point, paint;
            void main() {
                point = pos;
                paint = color;
                gl_Position = camera * vec4(pos, 1.);
            }`);
        attach(gl.FRAGMENT_SHADER, `
            precision highp float;
            precision highp sampler2DShadow;
            in vec3 point, paint;
            uniform mat4 sun;
            uniform sampler2DShadow shadows;
            uniform int pass, id;
            out vec4 pixel;
            void main() {
                if (pass == 1) {
                    pixel = vec4(float(id & 1), float((id >> 1) & 1), float((id >> 2) & 1), 1.);
                    return;
                }
                vec3 n = normalize(cross(dFdx(point), dFdy(point)));
                vec3 light = normalize(vec3(-.54, .85, .38));
                float key = max(dot(n, light), 0.);
                float shade = 1.;
                if (pass == 0 && key > 0.) {
                    vec3 q = (sun * vec4(point + n * .016, 1.)).xyz * .5 + .5;
                    q.z -= .00045;
                    shade = .25 * (textureOffset(shadows, q, ivec2(-1, -1)) +
                                   textureOffset(shadows, q, ivec2(1, -1)) +
                                   textureOffset(shadows, q, ivec2(-1, 1)) +
                                   textureOffset(shadows, q, ivec2(1, 1)));
                }
                vec3 ambient = vec3(.62,.68,.81) + n.y * .14;
                vec3 color = paint * (ambient + key * shade * vec3(.42,.37,.26));
                pixel = vec4(color + vec3(.025, .018, .029), 1.);
            }`);
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
        gl.useProgram(program);
        const uniform = name => gl.getUniformLocation(program, name);
        const projection = uniform('camera'), pass = uniform('pass'), id = uniform('id');
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        for (const i of [0, 1]) {
            gl.enableVertexAttribArray(i);
            gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12);
        }
        gl.enable(gl.DEPTH_TEST);

        // Static lighting only needs a new depth map when an object disappears.
        const size = 1024;
        const sun = camera(-.96, .91, size / 16, size, size, size / 2, size * .54);
        gl.uniformMatrix4fv(uniform('sun'), false, sun);
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        const depth = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, depth);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texture, 0);
        gl.drawBuffers([gl.NONE]);
        gl.readBuffer(gl.NONE);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);

        let groups;
        function upload(parts) {
            const data = new Float32Array(parts.reduce((n, part) => n + part.length, 0));
            let offset = 0;
            groups = parts.map(part => {
                const start = offset / 6;
                data.set(part, offset);
                offset += part.length;
                return { start, count: part.length / 6 };
            });
            gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        }
        function paint(matrix, mode, hidden = 0) {
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            gl.uniform1i(pass, mode);
            gl.uniformMatrix4fv(projection, false, matrix);
            groups.forEach(({ start, count }, i) => {
                if (hidden & (1 << i)) return;
                gl.uniform1i(id, i);
                gl.drawArrays(gl.TRIANGLES, start, count);
            });
        }
        function shadow(hidden) {
            gl.bindTexture(gl.TEXTURE_2D, null);
            gl.bindFramebuffer(gl.FRAMEBUFFER, depth);
            gl.viewport(0, 0, size, size);
            paint(sun, 2, hidden);
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.bindTexture(gl.TEXTURE_2D, texture);
        }
        function resize(w, h) {
            if (canvas.width !== w) canvas.width = w;
            if (canvas.height !== h) canvas.height = h;
            gl.viewport(0, 0, w, h);
        }
        function thumbnail(model, dest) {
            const n = dest.width;
            resize(n, n);
            upload([model]);
            paint(camera(.43, .35, n * .77, n, n, n * .5, n * .85), 2);
            dest.getContext('2d').drawImage(canvas, 0, 0);
        }
        // Render a depth-tested object ID pass only on taps. Hidden objects behind
        // buildings cannot be selected. Nearby visible pixels help on touchscreens.
        function pick(matrix, hidden, u, v, radius) {
            paint(matrix, 1, hidden);
            const x = Math.round(u * canvas.width), y = Math.round((1 - v) * canvas.height);
            const n = 2 * radius + 1;
            const pixels = new Uint8Array(n * n * 4);
            gl.readPixels(x - radius, y - radius, n, n, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
            let nearest = Infinity, hit = 0;
            for (let i = 0; i < n * n; i++) {
                // A different ID occupies each corner of the RGB cube. Reject
                // multisampled edge pixels instead of selecting an unrelated ID.
                const r = pixels[4*i], g = pixels[4*i + 1], b = pixels[4*i + 2];
                if (r % 255 || g % 255 || b % 255) continue;
                const value = (r + 2*g + 4*b) / 255;
                const distance = (i % n - radius) ** 2 + (Math.floor(i / n) - radius) ** 2;
                if (value && distance < nearest && distance <= radius * radius) {
                    nearest = distance;
                    hit = value;
                }
            }
            return hit;
        }
        function dispose() {
            gl.deleteFramebuffer(depth);
            gl.deleteTexture(texture);
            gl.deleteBuffer(buffer);
            gl.deleteProgram(program);
        }
        return { upload, shadow, resize, thumbnail, pick, dispose, draw: (matrix, hidden) => paint(matrix, 0, hidden) };
    }

    win.createGame = api => {
        const { field, stat } = api;
        const models = win.createModels();
        const canvas = document.createElement('canvas');
        canvas.className = 'isles-view';
        canvas.setAttribute('aria-hidden', 'true');
        field.before(canvas);
        const gpu = renderer(canvas);
        const root = field.parentElement;
        if (!gpu) {
            root.querySelector('.game-play').disabled = true;
            return {
                key: 'pocketIslesHigh', minWidth: 320, height: 500, icon: '',
                start: 'WebGL 2 required', description: 'Your browser could not start the 3D view.',
                hint: 'Try enabling hardware acceleration or using another browser.', draw() {}
            };
        }
        const maxLives = 5;
        const hint = 'Drag to rotate. You have ' + maxLives + ' lives per island.';
        const hearts = document.createElement('span');
        hearts.className = 'isles-lives';
        hearts.setAttribute('role', 'img');
        hearts.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 21C8 17 1 13 1 7.6C1 1.3 9 .1 12 5C15 .1 23 1.3 23 7.6C23 13 16 17 12 21Z"/>
        </svg>`.repeat(maxLives);
        stat.after(hearts);
        field.innerHTML = `
            <div class="isles-stage" tabindex="0" role="group" aria-label="Island. Drag or use arrows to rotate. Use plus and minus to zoom, WASD to aim and Enter to select."></div>
            <div class="isles-tools">
                <button aria-label="Zoom out" title="Zoom out (−)">−</button>
                <button title="Reset view (Home)" aria-label="Reset view">Drag to rotate</button>
                <button aria-label="Zoom in" title="Zoom in (+)">+</button>
            </div>
            <div class="isles-tray">
                <div><strong></strong><span>Tap below for a hint (½ points)</span></div>
                <div class="isles-list"></div>
            </div>
            <div class="isles-note" role="status"></div>
            <div class="isles-ring" hidden></div>
            <div class="isles-cursor" hidden></div>
            <button class="isles-next" hidden>Next island →</button>`;
        const stage = field.querySelector('.isles-stage');
        const note = field.querySelector('.isles-note');
        const list = field.querySelector('.isles-list');
        const counter = field.querySelector('strong');
        const ring = field.querySelector('.isles-ring');
        const next = field.querySelector('.isles-next');
        const [minus, center, plus] = field.querySelectorAll('.isles-tools button');
        const cursor = field.querySelector('.isles-cursor');
        const pointers = new Map();
        const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
        const total = 5;
        let level, items, found, hidden, matrix, yaw, pitch, zoom, panX, panY;
        let dirty, shadowDirty, drag, pinch, messageLife, hinted, hintLife;
        let hintsUsed = 0;
        let targetYaw, targetPitch, targetZoom;
        let lives, checkpoint;
        let width, height, ratio, focusX, focusY, unit;

        function clearHint() {
            hinted = null;
            ring.hidden = true;
        }
        function home() {
            clearHint();
            cursor.hidden = true;
            yaw = targetYaw = .37;
            pitch = targetPitch = .67;
            zoom = targetZoom = 1;
            panX = panY = 0;
            dirty = true;
        }
        function message(text) {
            note.textContent = text;
            messageLife = 105;
        }
        function setLives(count) {
            lives = count;
            hearts.setAttribute('aria-label', lives + ' of ' + maxLives + ' lives left');
            [...hearts.children].forEach((heart, i) => heart.classList.toggle('lost', i >= lives));
        }
        function checklist() {
            counter.textContent = 'Found ' + found + ' / ' + total;
        }
        function shuffle(pool) {
            const copy = pool.slice();
            for (let i = copy.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [copy[i], copy[j]] = [copy[j], copy[i]];
            }
            return copy;
        }
        function resetBoard() {
            release();
            home();
            setLives(maxLives);
            hidden = found = 0;
            shadowDirty = true;
            next.hidden = true;
            field.querySelectorAll('.isles-hit,.isles-miss').forEach(el => el.remove());
            note.textContent = '';
            for (const item of items) {
                item.helped = false;
                item.button.disabled = false;
                item.button.setAttribute('aria-label', 'Hint for ' + item.name);
            }
            checklist();
        }
        function restartLevel() {
            api.add(checkpoint.score - api.score);
            hintsUsed = checkpoint.hints;
            resetBoard();
        }
        function loadIsland(index) {
            level = index;
            checkpoint = { score: api.score, hints: hintsUsed };
            const site = models.sites[index];
            const nameTag = document.createElement('span');
            nameTag.textContent = '· ' + site.name;
            stat.replaceChildren((index + 1) + '/' + models.sites.length, nameTag);
            root.style.setProperty('--water', site.water);
            list.replaceChildren();
            const spots = shuffle(site.spots);
            // Include at least one raised target on every island.
            const raised = spots.findIndex(([, y]) => y > 0);
            if (raised >= total) {
                const swap = Math.floor(Math.random() * total);
                [spots[swap], spots[raised]] = [spots[raised], spots[swap]];
            }
            const names = shuffle(models.items);
            const size = .89 - index * .085;
            const parts = [models.island(site)];
            items = names.slice(0, total).map((name, i) => {
                const [x, y, z] = spots[i];
                const button = document.createElement('button');
                button.innerHTML = '<canvas width="128" height="128" aria-hidden="true"></canvas>' + name;
                button.addEventListener('click', () => reveal(i));
                gpu.thumbnail(models.item(name), button.firstChild);
                list.append(button);
                const angle = Math.atan2(x, z);
                parts.push(models.item(name, x, y, z, angle, size));
                return { x, y: y + size * .42, z, angle, button, name };
            });
            // IDs 1–5 are unique targets. ID 6 blocks picks through foreground props.
            parts.push(models.clutter(spots.slice(total).concat(site.decoySpots), names.slice(total), size));
            gpu.upload(parts);
            resetBoard();
        }
        function project({ x, y, z }) {
            const m = matrix;
            return [(1 + m[0]*x + m[4]*y + m[8]*z + m[12]) * width / 2,
                (1 - m[1]*x - m[5]*y - m[9]*z - m[13]) * height / 2];
        }
        function reveal(index) {
            const item = items[index];
            if (!api.playing || item.button.disabled) return;
            release();
            if (!item.helped) hintsUsed++;
            cursor.hidden = true;
            item.helped = true;
            hinted = item;
            hintLife = 230;
            targetYaw = yaw + Math.atan2(Math.sin(item.angle - yaw), Math.cos(item.angle - yaw));
            targetPitch = 1.02;
            targetZoom = 1.55;
            dirty = true;
            message(item.name + '  ·  +50 when found');
        }
        function changeZoom(value, x = focusX, y = focusY) {
            clearHint();
            targetZoom = clamp(value, 1, 2.65);
            const factor = targetZoom / zoom;
            panX = (panX + focusX - x) * factor + x - focusX;
            panY = (panY + focusY - y) * factor + y - focusY;
            if (targetZoom === 1) panX = panY = 0;
            dirty = true;
        }
        function render() {
            const intro = api.mode === 'start';
            const compact = height < 390 && width > height;
            const top = stage.offsetTop, areaHeight = stage.clientHeight;
            focusX = stage.offsetLeft + stage.clientWidth / 2;
            focusY = top + areaHeight * .53;
            unit = Math.min(stage.clientWidth / 10.6, areaHeight / 11);
            if (intro) {
                focusX = compact ? width * .25 : width / 2;
                focusY = compact ? height * .55 : height * .327;
                unit = Math.min(width / (compact ? 21 : 11), height / (compact ? 11.8 : 18.4));
            }
            if (hinted) {
                const depth = Math.sin(yaw) * hinted.x + Math.cos(yaw) * hinted.z;
                const pan = (zoom - 1) / .55;
                panX = -(Math.cos(yaw) * hinted.x - Math.sin(yaw) * hinted.z) * unit * zoom * pan;
                panY = (hinted.y * Math.cos(pitch) - Math.sin(pitch) * depth) * unit * zoom * pan;
            } else {
                const limit = (zoom - 1) * unit * 5.5;
                panX = clamp(panX, -limit, limit);
                panY = clamp(panY, -limit, limit);
            }
            matrix = camera(yaw, pitch, unit * zoom, width, height, focusX + panX, focusY + panY);
            if (shadowDirty) {
                gpu.shadow(hidden);
                shadowDirty = false;
            }
            gpu.resize(Math.round(width * ratio), Math.round(height * ratio));
            gpu.draw(matrix, hidden);
            if (hinted) {
                const [x, y] = project(hinted);
                ring.style.left = x + 'px';
                ring.style.top = y + 'px';
                ring.style.width = Math.max(43, unit * zoom * 1.26) + 'px';
                ring.hidden = Math.abs(targetYaw - yaw) > .12;
            }
            const label = zoom > 1.03 ? 'Pan · Reset view' : 'Drag to rotate';
            if (center.textContent !== label) center.textContent = label;
            minus.disabled = targetZoom <= 1;
            plus.disabled = targetZoom >= 2.65;
            dirty = false;
        }
        function draw() {
            if (dirty) render();
        }
        function update() {
            if (messageLife > 0 && --messageLife === 0) note.textContent = '';
            if (hinted && --hintLife === 0) clearHint();
            if (yaw === targetYaw && pitch === targetPitch && zoom === targetZoom) return;
            const approach = (a, b) => api.reduced || Math.abs(b - a) < .002 ? b : a + (b - a) * .2;
            yaw = approach(yaw, targetYaw);
            pitch = approach(pitch, targetPitch);
            zoom = approach(zoom, targetZoom);
            dirty = true;
        }
        function tap(x, y, touch) {
            if (!api.playing || !next.hidden) return;
            draw();
            const radius = Math.round(ratio * (touch ? 14 : 6));
            const hit = gpu.pick(matrix, hidden, x / width, y / height, radius);
            const item = items[hit - 1];
            if (item && !item.button.disabled) {
                hidden |= 1 << hit;
                shadowDirty = true;
                const points = item.helped ? 50 : 100;
                api.add(points);
                item.button.disabled = true;
                item.button.setAttribute('aria-label', item.name + ' found');
                if (hinted === item) home();
                message(item.name + '   +' + points);
                found++;
                checklist();
                if (found === total) {
                    if (level === models.sites.length - 1) {
                        api.end('All found!', hintsUsed ? 'Hints used ' + hintsUsed : 'No hints');
                    } else {
                        message(models.sites[level].name + ' complete!');
                        next.hidden = false;
                        next.focus({ preventScroll: true });
                    }
                }
            } else {
                setLives(lives - 1);
                if (!lives) {
                    const detail = level ? 'You keep ' + checkpoint.score + ' points from earlier islands.'
                        : 'Try again with the same objects in the same places.';
                    api.failLevel('Out of lives', models.sites[level].name + '  ·  Found ' + found + ' of ' + total, detail);
                } else {
                    message(lives === 1 ? 'Last life!' : 'Miss  ·  ' + lives + ' lives left');
                }
            }
            // Restore the colour pass in the same frame, even after a miss.
            render();
            if (!api.playing || !next.hidden) return;
            const ping = document.createElement('span');
            ping.className = item ? 'isles-hit' : 'isles-miss';
            ping.style.left = x + 'px';
            ping.style.top = y + 'px';
            field.append(ping);
            setTimeout(() => ping.remove(), 540);
        }

        function release() {
            drag = pinch = null;
            pointers.clear();
        }
        function location(e) {
            const rect = field.getBoundingClientRect();
            return { x: (e.clientX - rect.left) * width / rect.width, y: (e.clientY - rect.top) * height / rect.height };
        }
        function separation() {
            const [a, b] = pointers.values();
            return Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
        }
        stage.addEventListener('pointerdown', e => {
            if (e.button || !api.playing || !next.hidden) return;
            cursor.hidden = true;
            stage.focus({ preventScroll: true });
            const p = location(e);
            stage.setPointerCapture(e.pointerId);
            pointers.set(e.pointerId, p);
            if (pointers.size === 1) drag = { ...p, yaw, pitch, panX, panY, moved: false };
            else {
                drag = null;
                pinch = { gap: separation(), zoom };
            }
        });
        stage.addEventListener('pointermove', e => {
            if (!pointers.has(e.pointerId)) return;
            const p = location(e);
            pointers.set(e.pointerId, p);
            if (pinch && pointers.size === 2) {
                const [a, b] = pointers.values();
                changeZoom(pinch.zoom * separation() / pinch.gap, (a.x + b.x) / 2, (a.y + b.y) / 2);
                zoom = targetZoom;
            } else if (drag) {
                const dx = p.x - drag.x, dy = p.y - drag.y;
                if (!drag.moved && Math.hypot(dx, dy) < 6) return;
                drag.moved = true;
                clearHint();
                if (zoom > 1.03) {
                    panX = drag.panX + dx;
                    panY = drag.panY + dy;
                } else {
                    yaw = targetYaw = drag.yaw - dx * 5.5 / width;
                    pitch = targetPitch = clamp(drag.pitch + dy * 2.4 / height, .38, 1.26);
                }
                dirty = true;
            }
        });
        stage.addEventListener('pointerup', e => {
            if (!pointers.has(e.pointerId)) return;
            pointers.delete(e.pointerId);
            // Some devices coalesce the last movement into the pointerup event.
            const p = location(e);
            if (drag && !drag.moved && Math.hypot(p.x - drag.x, p.y - drag.y) < 6) {
                tap(drag.x, drag.y, e.pointerType !== 'mouse');
            }
            if (!pointers.size) release();
        });
        stage.addEventListener('pointercancel', release);
        stage.addEventListener('wheel', e => {
            if (!api.playing || !next.hidden) return;
            e.preventDefault();
            drag = null;
            const p = location(e);
            changeZoom(zoom * Math.exp(-e.deltaY * .003), p.x, p.y);
            zoom = targetZoom;
        }, { passive: false });
        // Allow precise keyboard selection without disclosing object positions.
        field.addEventListener('keydown', e => {
            if (e.altKey || e.ctrlKey || e.metaKey || !api.playing || !next.hidden || e.target.closest('button')) return;
            const dx = Number(e.code === 'KeyD') - Number(e.code === 'KeyA');
            const dy = Number(e.code === 'KeyS') - Number(e.code === 'KeyW');
            const x = cursor.hidden ? focusX : cursor.offsetLeft;
            const y = cursor.hidden ? focusY : cursor.offsetTop;
            if (dx || dy) {
                const speed = e.shiftKey ? 24 : 9;
                cursor.hidden = false;
                cursor.style.left = clamp(x + dx * speed, 0, width) + 'px';
                cursor.style.top = clamp(y + dy * speed, 0, stage.clientHeight) + 'px';
            } else if (!cursor.hidden && (e.code === 'Enter' || e.code === 'Space')) {
                if (!e.repeat) tap(x, y, false);
            } else return;
            e.preventDefault();
        });
        minus.onclick = () => changeZoom(targetZoom - .55);
        plus.onclick = () => changeZoom(targetZoom + .55);
        center.onclick = home;
        next.onclick = () => {
            loadIsland(level + 1);
            stage.focus({ preventScroll: true });
        };

        loadIsland(0);
        return {
            key: 'pocketIslesHigh', minWidth: 320, height: 500, icon: '',
            description: 'Find the five objects on your list. Each miss costs a life.',
            hint, start: 'Start search',
            reset() {
                hintsUsed = 0;
                if (found) loadIsland(0);
                dirty = true;
            },
            resize() {
                width = root.clientWidth;
                height = root.clientHeight;
                ratio = Math.min(2, devicePixelRatio, 2100 / Math.max(width, height));
                dirty = true;
            },
            keydown(e) {
                if (!next.hidden) return;
                if (e.key === 'Home') home();
                else if (e.key === '+' || e.key === '=') changeZoom(targetZoom + .55);
                else if (e.key === '-') changeZoom(targetZoom - .55);
                else if (e.key.startsWith('Arrow')) {
                    clearHint();
                    if (e.key === 'ArrowLeft') targetYaw -= .42;
                    if (e.key === 'ArrowRight') targetYaw += .42;
                    if (e.key === 'ArrowUp') targetPitch = Math.min(1.26, targetPitch + .17);
                    if (e.key === 'ArrowDown') targetPitch = Math.max(.38, targetPitch - .17);
                } else return;
                e.preventDefault();
            },
            update, draw, release, restartLevel,
            stop: gpu.dispose
        };
    };
})();
