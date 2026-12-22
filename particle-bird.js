(() => {
    'use strict';

    const canvas = document.getElementById('particleBirdCanvas');
    const context = canvas?.getContext('2d');
    if (!context) return;

    const desktop = canvas.parentElement;
    const wide = matchMedia('(min-width: 1000px) and (min-height: 650px)');
    const reduceMotion = () => document.documentElement.dataset.motion === 'reduce';
    const image = new Image();
    const dots = [];
    const size = 128;
    let frame = null;
    let lastTime = 0;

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
                color: `rgb(${r} ${g} ${b} / ${0.77 + 0.23 * brightness})`
            });
        }
    }

    function paint() {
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
    }

    function animate(now) {
        const dt = Math.min(2, Math.max(0, (now - lastTime) * 0.06));
        lastTime = now;
        const damping = Math.pow(0.84, dt);
        let moving = false;
        for (const dot of dots) {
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
        paint();
        frame = moving ? requestAnimationFrame(animate) : null;
    }

    function wake() {
        if (frame !== null) return;
        lastTime = performance.now();
        frame = requestAnimationFrame(animate);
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
            wake();
        }
    }

    function refresh() {
        cancelAnimationFrame(frame);
        frame = null;
        desktop.removeEventListener('pointermove', scatter);
        if (!wide.matches || document.hidden) return;
        const { width, height } = desktop.getBoundingClientRect();
        if (!width || !height) return;
        if (!image.src) {
            image.src = 'assets/bird-painting.webp';
            return;
        }
        if (!image.complete || !image.naturalWidth) return;
        const firstPaint = !dots.length;
        if (firstPaint) sample();
        const ratio = Math.min(devicePixelRatio, 2, 2048 / Math.max(width, height));
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        if (!firstPaint || reduceMotion()) {
            for (const dot of dots) dot.dx = dot.dy = dot.vx = dot.vy = 0;
        } else {
            wake();
        }
        paint();
        if (!reduceMotion()) desktop.addEventListener('pointermove', scatter, { passive: true });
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
