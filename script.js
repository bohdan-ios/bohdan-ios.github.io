(() => {
    'use strict';

    const assets = document.currentScript.dataset;
    const desktop = matchMedia('(min-width: 1000px) and (min-height: 650px)');
    const downloads = new Map();

    function load(url, style = false) {
        if (!downloads.has(url)) {
            const node = document.createElement(style ? 'link' : 'script');
            if (style) {
                node.rel = 'stylesheet';
                node.href = url;
            } else {
                node.src = url;
            }
            downloads.set(url, new Promise((resolve, reject) => {
                node.onload = resolve;
                node.onerror = () => {
                    downloads.delete(url);
                    node.remove();
                    reject(new Error('Unable to load ' + url));
                };
                document.head.append(node);
            }));
        }
        return downloads.get(url);
    }

    function showArtwork() {
        if (desktop.matches) load(assets.src).catch(() => {
            // The profile remains usable without the decorative canvas.
        });
    }
    desktop.addEventListener('change', showArtwork);
    showArtwork();

    const shelf = document.getElementById('shelf');
    const titlebar = document.getElementById('bar');
    const minimized = new Map();
    const email = document.getElementById('email');
    email.textContent = 'contact@bohdanios.com';
    email.href = 'mailto:' + email.textContent;

    // Desktop windows can be rearranged independently. Compact layouts use
    // native modal focus containment and stack child windows above their parent.
    const stack = [];
    const spotlight = document.getElementById('spotlight');
    const menuBar = document.getElementById('menubar');
    let activeGame;

    function syncGame() {
        const next = !spotlight.open && !document.hidden ? stack.at(-1)?.game : null;
        if (next === activeGame) return;
        activeGame?.pause();
        activeGame = next;
        activeGame?.resume();
    }

    function activate(win) {
        const index = stack.indexOf(win);
        if (index >= 0) stack.splice(index, 1);
        stack.push(win);
        stack.forEach((entry, i) => {
            entry.style.zIndex = 10 + i;
            entry.classList.toggle('front', entry === win);
        });
        syncGame();
    }
    new MutationObserver(syncGame).observe(spotlight, { attributeFilter: ['open'] });
    document.addEventListener('visibilitychange', syncGame);
    document.addEventListener('keydown', event => {
        const top = stack.findLast(win => win.open);
        if (!event.defaultPrevented && event.key === 'Escape' && !spotlight.open &&
            top && !top.matches(':modal')) {
            event.preventDefault();
            top.close();
        }
    });

    async function startGame(win) {
        const status = document.createElement('div');
        status.className = 'actions';
        status.setAttribute('role', 'status');
        status.textContent = 'Loading ' + win.getAttribute('aria-label') + '…';
        win.append(status);
        const minimize = win.querySelector('.minimize');
        minimize.disabled = true;
        try {
            const { src, href, modelsSrc, levelsSrc } = win.dataset;
            await Promise.all([
                load(assets.arcadeSrc), load(assets.href, true),
                load(src), href && load(href, true), modelsSrc && load(modelsSrc), levelsSrc && load(levelsSrc)
            ]);
            // Closing or reopening the window discards this particular launch.
            if (!win.open || !status.isConnected) return;
            win.game = window.mountArcade(win);
            status.remove();
            minimize.disabled = false;
            syncGame();
        } catch {
            status.innerHTML = 'Game unavailable. <button class="primary">Try again</button>';
            status.querySelector('button').onclick = () => {
                status.remove();
                startGame(win);
            };
        }
    }

    function openWindow(win) {
        if (win.open) {
            // A Spotlight result can already be underneath another modal.
            while (stack.at(-1) !== win && stack.at(-1)?.matches(':modal')) {
                const above = stack.at(-1);
                above.close();
                detach(above);
            }
            activate(win);
            if (!win.game) win.focus({ preventScroll: true });
            return;
        }
        const tile = minimized.get(win);
        if (tile) {
            tile.remove();
            minimized.delete(win);
            shelf.hidden = !minimized.size;
        }
        if (desktop.matches && !document.querySelector('dialog:modal')) win.show();
        else win.showModal();
        activate(win);
        if (!tile) {
            win.querySelector('.pane')?.scrollTo(0, 0);
            if (win.dataset.src) startGame(win);
        }
    }

    function detach(win) {
        const index = stack.indexOf(win);
        if (index < 0) return;
        stack.splice(index, 1);
        win.classList.remove('front');
        const top = stack.at(-1);
        top?.classList.add('front');
        syncGame();
        if (minimized.has(win)) return;
        if (win.dataset.src) {
            win.game?.stop();
            delete win.game;
            win.querySelector('.actions')?.remove();
        }
        if (win.classList.contains('expanded')) maximize(win);
        win.classList.remove('moved');
    }

    function minimize(win) {
        const tile = document.createElement('button');
        const name = win.getAttribute('aria-label');
        tile.textContent = '↗ ' + name;
        tile.setAttribute('aria-label', 'Restore ' + name);
        tile.addEventListener('click', () => openWindow(win));
        minimized.set(win, tile);
        shelf.append(tile);
        shelf.hidden = false;
        win.close();
        detach(win);
        tile.focus();
    }

    function maximize(win) {
        win.classList.remove('moved');
        const expanded = win.classList.toggle('expanded');
        const toggle = win.querySelector('.maximize');
        toggle.title = expanded ? 'Restore' : 'Maximize';
        toggle.setAttribute('aria-label', toggle.title + ' window');
        toggle.setAttribute('aria-pressed', String(expanded));
    }

    function enableDrag(win, bar) {
        let offset;
        bar.addEventListener('pointerdown', event => {
            if (!desktop.matches || event.button !== 0 || event.target.closest('button') ||
                event.pointerType !== 'mouse' || win.classList.contains('expanded')) return;
            const rect = win.getBoundingClientRect();
            offset = { x: event.clientX - rect.left, y: event.clientY - rect.top };
            bar.setPointerCapture(event.pointerId);
        });
        bar.addEventListener('pointermove', event => {
            if (!bar.hasPointerCapture(event.pointerId) || !offset) return;
            const x = Math.min(innerWidth - win.offsetWidth, Math.max(0, event.clientX - offset.x));
            const y = Math.min(innerHeight - win.offsetHeight, Math.max(menuBar.offsetHeight, event.clientY - offset.y));
            win.style.setProperty('--x', x + 'px');
            win.style.setProperty('--y', y + 'px');
            win.classList.add('moved');
        });
        bar.addEventListener('lostpointercapture', () => { offset = null; });
        bar.addEventListener('dblclick', e => {
            if (desktop.matches && !e.target.closest('button')) maximize(win);
        });
    }

    for (const win of document.querySelectorAll('dialog:not(#spotlight)')) {
        const bar = titlebar.content.firstElementChild.cloneNode(true);
        bar.querySelector('strong').textContent = win.getAttribute('aria-label');
        bar.querySelector('.close').addEventListener('click', () => win.close());
        bar.querySelector('.minimize').addEventListener('click', () => minimize(win));
        bar.querySelector('.maximize').addEventListener('click', () => maximize(win));
        win.prepend(bar);
        enableDrag(win, bar);
        win.addEventListener('pointerdown', () => activate(win));
        win.addEventListener('focusin', () => {
            if (win.open && win !== stack.at(-1)) activate(win);
        });
        win.addEventListener('close', () => {
            if (!win.open) detach(win);
        });
    }
    for (const win of document.querySelectorAll('dialog')) {
        win.addEventListener('click', event => {
            if (event.target !== win) return;
            const rect = win.getBoundingClientRect();
            if (event.clientX < rect.left || event.clientX > rect.right ||
                event.clientY < rect.top || event.clientY > rect.bottom) win.close();
        });
    }
    window.addEventListener('resize', () => {
        for (const win of document.querySelectorAll('dialog.moved')) win.classList.remove('moved');
    });
    for (const trigger of document.querySelectorAll('[data-window]')) {
        const win = document.getElementById(trigger.dataset.window);
        trigger.setAttribute('aria-haspopup', 'dialog');
        trigger.setAttribute('aria-controls', win.id);
        trigger.addEventListener('click', event => {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            openWindow(win);
        });
    }
    document.querySelector('.dock').hidden = false;
})();
