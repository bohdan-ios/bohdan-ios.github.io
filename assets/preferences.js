// Apply the saved appearance before the first paint, including in private sessions.
(() => {
    'use strict';

    const key = 'bohdan.desktop.v1';
    const root = document.documentElement;
    const dark = matchMedia('(prefers-color-scheme: dark)');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const options = {
        theme: ['auto', 'light', 'dark'],
        wall: ['default', 'aurora', 'sunset', 'graphite'],
        accent: ['blue', 'purple', 'rose', 'green', 'orange'],
        view: ['grid', 'list'],
        clock24: [false, true],
        motion: [false, true]
    };

    function validate(value) {
        const next = {};
        for (const [name, choices] of Object.entries(options)) {
            next[name] = choices.includes(value?.[name]) ? value[name] : choices[0];
        }
        return next;
    }

    let prefs = validate();
    let saved = true;
    try {
        prefs = validate(JSON.parse(localStorage.getItem(key)));
    } catch {
        saved = false;
    }

    function apply() {
        root.dataset.theme = prefs.theme === 'auto' ? (dark.matches ? 'dark' : 'light') : prefs.theme;
        root.dataset.wall = prefs.wall;
        root.dataset.accent = prefs.accent;
        root.dataset.view = prefs.view;
        const motion = prefs.motion || reduce.matches ? 'reduce' : 'full';
        if (root.dataset.motion !== motion) root.dataset.motion = motion;
    }
    apply();

    document.addEventListener('DOMContentLoaded', () => {
        const controls = document.getElementById('preferences');
        const quickTheme = document.getElementById('quick-theme');
        const clock = document.getElementById('clock');
        const day = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

        function tick() {
            const now = new Date();
            const time = now.toLocaleTimeString('en-US', {
                hour: prefs.clock24 ? '2-digit' : 'numeric', minute: '2-digit',
                hourCycle: prefs.clock24 ? 'h23' : 'h12'
            });
            clock.dateTime = now.toISOString();
            clock.title = now.toLocaleDateString(undefined, { dateStyle: 'full' });
            clock.firstElementChild.textContent = day.format(now);
            clock.lastElementChild.textContent = time;
        }
        let timer;
        function schedule() {
            clearTimeout(timer);
            if (document.hidden) return;
            tick();
            timer = setTimeout(schedule, 60000 - Date.now() % 60000);
        }
        document.addEventListener('visibilitychange', schedule);

        function render() {
            apply();
            for (const input of controls.querySelectorAll('input')) {
                input.checked = input.type === 'radio' ? prefs[input.name] === input.value : prefs[input.name];
            }
            controls.elements.motion.disabled = reduce.matches;
            controls.elements.motion.checked = root.dataset.motion === 'reduce';
            document.getElementById('system-motion').hidden = !reduce.matches;
            for (const button of document.querySelectorAll('button[data-view]')) {
                button.setAttribute('aria-pressed', String(button.dataset.view === prefs.view));
            }
            quickTheme.title = root.dataset.theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode';
            quickTheme.setAttribute('aria-label', quickTheme.title);
            document.getElementById('save-note').textContent = saved ? 'Saved on this device' : 'For this visit only';
            schedule();
        }

        function set(next) {
            prefs = validate(next);
            try {
                localStorage.setItem(key, JSON.stringify(prefs));
                saved = true;
            } catch {
                saved = false;
            }
            render();
        }

        controls.addEventListener('change', ({ target }) => {
            const value = target.type === 'checkbox' ? target.checked : target.value;
            set({ ...prefs, [target.name]: value });
        });
        document.getElementById('reset').addEventListener('click', () => set({}));
        quickTheme.addEventListener('click', () => set({
            ...prefs, theme: root.dataset.theme === 'light' ? 'dark' : 'light'
        }));
        for (const button of document.querySelectorAll('button[data-view]')) {
            button.addEventListener('click', () => set({ ...prefs, view: button.dataset.view }));
        }
        dark.addEventListener('change', render);
        reduce.addEventListener('change', render);
        render();
    });
})();
