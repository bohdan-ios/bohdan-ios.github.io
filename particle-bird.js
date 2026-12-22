(() => {
    'use strict';

    let canvas = document.getElementById('particleBirdCanvas');
    if (!canvas) return;
    let paint;

    const desktop = canvas.parentElement;
    const wide = matchMedia('(min-width: 1000px) and (min-height: 650px)');
    const reduceMotion = () => document.documentElement.dataset.motion === 'reduce';
    const image = new Image();
    const dots = [];
    const size = 128;
    let frame = null;
    let lastTime = null;
    let pointer = null;

    // Sample the painting just once. Keep positions in artwork coordinates
    // so resizing a window never reshuffles the feathers.
    function sample() {
        const tile = document.createElement('canvas');
        tile.width = tile.height = size;
        const brush = tile.getContext('2d');
        brush.drawImage(image, 0, 0, size, size);
        const data = brush.getImageData(0, 0, size, size).data;
        for (let i = 0; i < data.length; i += 4) {
            const r = data[i], g = data[i + 1], b = data[i + 2];
            if (r + g + b < 90 || data[i + 3] < 128) continue;
            const brightness = (r + g + b) / (3 * 255);
            const x = (i / 4) % size + Math.random();
            const y = Math.floor(i / 4 / size) + Math.random();
            dots.push({
                x, y,
                dx: (Math.random() - 0.5) * 48,
                dy: (Math.random() - 0.5) * 48,
                vx: 0, vy: 0,
                radius: 0.31 + 0.23 * brightness + Math.random() * 0.12,
                r, g, b, alpha: 0.77 + 0.23 * brightness
            });
        }
    }

    // One point per feather. Only the positions change from frame to frame.
    function gpuPainter(gl) {
        const program = gl.createProgram();
        function attach(type, code) {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, code);
            gl.compileShader(shader);
            gl.attachShader(program, shader);
            gl.deleteShader(shader);
        }
        attach(gl.VERTEX_SHADER, `
            attribute vec2 position;
            attribute vec4 color;
            attribute float radius;
            uniform vec3 scale;
            varying lowp vec4 tint;
            varying mediump vec2 circle;
            void main() {
                gl_Position = vec4(position * scale.xy, 0.0, 1.0);
                float r = radius * scale.z;
                float diameter = ceil(2.0 * r + 1.0);
                gl_PointSize = diameter;
                circle = vec2(r, diameter);
                tint = color;
            }
        `);
        attach(gl.FRAGMENT_SHADER, `
            precision mediump float;
            varying lowp vec4 tint;
            varying mediump vec2 circle;
            void main() {
                float d = length(gl_PointCoord - 0.5) * circle.y;
                float alpha = tint.a * clamp(circle.x + 0.5 - d, 0.0, 1.0);
                gl_FragColor = vec4(tint.rgb * alpha, alpha);
            }
        `);
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
        gl.useProgram(program);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

        function attribute(name, length, stride, offset) {
            const index = gl.getAttribLocation(program, name);
            gl.enableVertexAttribArray(index);
            gl.vertexAttribPointer(index, length, gl.FLOAT, false, stride * 4, offset * 4);
        }
        const scale = gl.getUniformLocation(program, 'scale');
        const style = new Float32Array(dots.length * 5);
        dots.forEach(({ r, g, b, alpha, radius }, i) => {
            style.set([r / 255, g / 255, b / 255, alpha, radius], i * 5);
        });
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, style, gl.STATIC_DRAW);
        attribute('color', 4, 5, 0);
        attribute('radius', 1, 5, 4);

        const positions = new Float32Array(dots.length * 2);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, positions.byteLength, gl.DYNAMIC_DRAW);
        attribute('position', 2, 2, 0);

        return function paint() {
            const { width, height } = canvas;
            const unit = Math.min(width, height) / size;
            gl.viewport(0, 0, width, height);
            gl.uniform3f(scale, 2 * unit / width, -2 * unit / height, unit);
            let i = 0;
            for (const dot of dots) {
                positions[i++] = dot.x + dot.dx - size / 2;
                positions[i++] = dot.y + dot.dy - size / 2;
            }
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, positions);
            gl.drawArrays(gl.POINTS, 0, dots.length);
        };
    }

    function canvasPainter() {
        const context = canvas.getContext('2d');
        if (!context) return null;
        for (const dot of dots) dot.color = `rgb(${dot.r} ${dot.g} ${dot.b} / ${dot.alpha})`;
        return function paint() {
            const { width, height } = canvas;
            const side = Math.min(width, height);
            context.resetTransform();
            context.clearRect(0, 0, width, height);
            context.translate((width - side) / 2, (height - side) / 2);
            context.scale(side / size, side / size);
            for (const dot of dots) {
                context.fillStyle = dot.color;
                context.beginPath();
                context.arc(dot.x + dot.dx, dot.y + dot.dy, dot.radius, 0, Math.PI * 2);
                context.fill();
            }
        };
    }

    function setupPainter() {
        const gl = canvas.getContext('webgl', {
            antialias: false, depth: false, failIfMajorPerformanceCaveat: true
        });
        if (!gl) return canvasPainter();
        // A canvas that already owns a WebGL context cannot switch to 2D.
        function fallback() {
            const replacement = canvas.cloneNode(false);
            canvas.replaceWith(replacement);
            canvas = replacement;
            return canvasPainter();
        }
        const draw = gpuPainter(gl);
        if (!draw) return fallback();
        canvas.addEventListener('webglcontextlost', () => {
            paint = fallback();
            refresh();
        }, { once: true });
        return draw;
    }

    function animate(now) {
        if (pointer) {
            scatter(pointer);
            pointer = null;
        }
        // An input event can arrive after the timestamp of the next frame.
        // Give the first impulse a full step even then.
        const dt = lastTime === null ? 1 : Math.min(2, Math.max(0, (now - lastTime) * 0.06));
        lastTime = now;
        const damping = Math.pow(0.84, dt);
        let changed = false;
        let moving = false;
        for (const dot of dots) {
            if (!dot.vx && !dot.vy && !dot.dx && !dot.dy) continue;
            changed = true;
            dot.vx = (dot.vx - dot.dx * 0.045 * dt) * damping;
            dot.vy = (dot.vy - dot.dy * 0.045 * dt) * damping;
            dot.dx += dot.vx * dt;
            dot.dy += dot.vy * dt;
            if (Math.abs(dot.dx) + Math.abs(dot.dy) + Math.abs(dot.vx) + Math.abs(dot.vy) < 0.01) {
                dot.dx = dot.dy = dot.vx = dot.vy = 0;
            } else {
                moving = true;
            }
        }
        if (changed) paint();
        frame = moving ? requestAnimationFrame(animate) : null;
    }

    function wake() {
        if (frame !== null) return;
        lastTime = null;
        frame = requestAnimationFrame(animate);
    }

    // Process only the most recent pointer position per display frame.
    function onPointerMove(event) {
        pointer = event;
        wake();
    }

    function scatter(event) {
        const rect = canvas.getBoundingClientRect();
        const unit = Math.min(rect.width, rect.height) / size;
        if (!unit) return;
        const x = (event.clientX - rect.left - rect.width / 2) / unit + size / 2;
        const y = (event.clientY - rect.top - rect.height / 2) / unit + size / 2;
        const radius = 15;
        // Impulses, rather than continuous forces, let the bird settle even
        // when the pointer is parked over it.
        for (const dot of dots) {
            const dx = dot.x + dot.dx - x;
            const dy = dot.y + dot.dy - y;
            const d2 = dx * dx + dy * dy;
            if (d2 >= radius * radius || !d2) continue;
            const force = (1 / Math.sqrt(d2) - 1 / radius) * 2;
            dot.vx = dx * force;
            dot.vy = dy * force;
        }
    }

    function refresh() {
        cancelAnimationFrame(frame);
        frame = null;
        pointer = null;
        desktop.removeEventListener('pointermove', onPointerMove);
        if (!wide.matches || document.hidden) return;
        const { width, height } = desktop.getBoundingClientRect();
        if (!width || !height) return;
        if (!image.src) {
            image.src = 'assets/bird-painting.webp';
            return;
        }
        if (!image.complete || !image.naturalWidth) return;
        const ratio = Math.min(devicePixelRatio, 2, 2048 / Math.max(width, height));
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        const firstPaint = !dots.length;
        if (firstPaint) {
            sample();
            paint = setupPainter();
        }
        if (!paint) return;
        if (!firstPaint || reduceMotion()) {
            for (const dot of dots) dot.dx = dot.dy = dot.vx = dot.vy = 0;
        } else {
            wake();
        }
        paint();
        if (!reduceMotion()) desktop.addEventListener('pointermove', onPointerMove, { passive: true });
    }

    const observer = new ResizeObserver(refresh);
    function sync() {
        observer.disconnect();
        if (wide.matches && !document.hidden) observer.observe(desktop);
        else refresh();
    }

    image.onload = refresh;
    wide.addEventListener('change', sync);
    new MutationObserver(refresh).observe(document.documentElement, { attributeFilter: ['data-motion'] });
    document.addEventListener('visibilitychange', sync);
    sync();
})();
