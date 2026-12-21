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

    const games = { bugs: 'BugSquasher', flappy: 'FlappySwift', runner: 'SwiftRunner' };
    const shelf = document.getElementById('shelf');
    const titlebar = document.getElementById('bar');
    const minimized = new Map();
    const email = document.getElementById('email');
    email.textContent = 'bbigboh@gmail.com';
    email.href = 'mailto:' + email.textContent;

    const allProjects = document.getElementById('all-projects');
    for (const item of document.getElementById('projects').children) {
        allProjects.append(item.cloneNode(true));
    }

    async function startGame(win) {
        win.querySelector('.error')?.remove();
        const minimizeButton = win.querySelector('.minimize');
        minimizeButton.disabled = true;
        win.setAttribute('aria-busy', 'true');
        try {
            await Promise.all([load(assets.href, true), load(win.dataset.src)]);
            if (!win.open) return;
            const game = window[games[win.id]];
            if (win.id === 'bugs') game.start();
            else game.init();
            minimizeButton.disabled = false;
        } catch {
            const error = document.createElement('p');
            error.className = 'error';
            error.setAttribute('role', 'alert');
            error.textContent = 'Could not start the game. Close this window and try again.';
            win.querySelector('.game-container').prepend(error);
        } finally {
            win.removeAttribute('aria-busy');
        }
    }

    function openWindow(win) {
        if (win.open) return;
        const tile = minimized.get(win);
        if (tile) {
            tile.remove();
            minimized.delete(win);
            shelf.hidden = !minimized.size;
        }
        win.showModal();
        if (!tile) win.querySelector('.pane')?.scrollTo(0, 0);
        if (games[win.id]) {
            if (tile) window[games[win.id]].resume();
            else startGame(win);
        }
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
        if (games[win.id]) window[games[win.id]].pause();
        win.close();
        // A nested project or game returns to the desktop when minimized.
        document.querySelector('dialog[open]')?.close();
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
            const y = Math.min(innerHeight - win.offsetHeight, Math.max(0, event.clientY - offset.y));
            win.style.setProperty('--x', x + 'px');
            win.style.setProperty('--y', y + 'px');
            win.classList.add('moved');
        });
        bar.addEventListener('lostpointercapture', () => { offset = null; });
        bar.addEventListener('dblclick', e => {
            if (desktop.matches && !e.target.closest('button')) maximize(win);
        });
    }

    for (const win of document.querySelectorAll('dialog')) {
        const bar = titlebar.content.firstElementChild.cloneNode(true);
        bar.querySelector('strong').textContent = win.getAttribute('aria-label');
        bar.querySelector('.close').addEventListener('click', () => win.close());
        bar.querySelector('.minimize').addEventListener('click', () => minimize(win));
        bar.querySelector('.maximize').addEventListener('click', () => maximize(win));
        win.prepend(bar);
        enableDrag(win, bar);
        win.addEventListener('close', () => {
            if (win.open) return;
            if (minimized.has(win)) return;
            if (games[win.id]) window[games[win.id]]?.stop();
            if (win.classList.contains('expanded')) maximize(win);
            win.classList.remove('moved');
        });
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
