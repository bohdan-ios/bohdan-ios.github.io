(() => {
    'use strict';

    const byId = id => document.getElementById(id);
    const queryWords = query => query.trim().toLowerCase().split(/\s+/);
    const files = byId('all-projects');
    const catalog = [...byId('projects').children].map(item => item.cloneNode(true));
    files.prepend(...catalog);
    const categories = [...byId('categories').querySelectorAll('button')];
    const filter = byId('finder-search');
    const groupNames = new Map(categories.map(btn => [btn.dataset.group, btn.textContent]));
    const tags = item => item.dataset.groups.split(' ').map(id => groupNames.get(id)).join(' ');

    function updateFinder(group = byId('categories').querySelector('[aria-pressed=true]').dataset.group) {
        for (const button of categories) {
            button.setAttribute('aria-pressed', String(button.dataset.group === group));
        }
        const words = queryWords(filter.value);
        let count = 0;
        for (const item of files.children) {
            const text = [item.textContent, tags(item), item.dataset.keywords].join(' ').toLowerCase();
            const included = group === 'all' || item.dataset.groups.split(' ').includes(group);
            item.hidden = !included || !words.every(word => text.includes(word));
            if (!item.hidden) count++;
        }
        byId('finder-empty').hidden = count !== 0;
        byId('finder-count').textContent = count === 1 ? '1 item' : count + ' items';
    }
    function resetFinder() {
        filter.value = '';
        updateFinder('all');
    }
    for (const button of categories) {
        button.addEventListener('click', () => updateFinder(button.dataset.group));
    }
    filter.addEventListener('input', () => updateFinder());
    filter.addEventListener('keydown', e => {
        if (e.key !== 'Enter' || e.isComposing) return;
        e.preventDefault();
        files.querySelector('a:not([hidden])')?.click();
    });
    byId('finder-empty').querySelector('button').addEventListener('click', () => {
        resetFinder();
        filter.focus();
    });
    resetFinder();

    const menu = byId('system-menu');
    const toggle = byId('system-button');
    const items = [...menu.querySelectorAll('button, a')];
    function setMenu(open) {
        menu.hidden = !open;
        toggle.setAttribute('aria-expanded', String(open));
    }
    toggle.addEventListener('click', () => setMenu(menu.hidden));
    document.addEventListener('pointerdown', e => {
        if (!e.target.closest('.system')) setMenu(false);
    });
    document.addEventListener('focusin', e => {
        if (!e.target.closest('.system')) setMenu(false);
    });
    menu.addEventListener('click', event => {
        if (menu.hidden || !event.target.closest('button, a')) return;
        setMenu(false);
        toggle.focus({ preventScroll: true });
    }, { capture: true });
    toggle.parentElement.addEventListener('keydown', e => {
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
        e.preventDefault();
        const index = items.indexOf(document.activeElement);
        setMenu(true);
        if (e.key === 'Home') items[0].focus();
        else if (e.key === 'End') items.at(-1).focus();
        else if (e.key === 'ArrowDown') items[(index + 1) % items.length].focus();
        else items[index <= 0 ? items.length - 1 : index - 1].focus();
    });

    const spotlight = byId('spotlight');
    const search = byId('spotlight-input');
    const results = byId('results');
    const commands = [];
    function add(label, category, trigger, keywords = '', icon) {
        const text = [label, category, keywords].join(' ').toLowerCase();
        commands.push({ label, category, trigger, text, icon });
    }
    for (const file of files.children) {
        const category = file.dataset.window ? (file.dataset.groups.startsWith('mac') ? 'macOS' : 'Web') : 'GitHub';
        add(file.querySelector('strong').textContent, category, file, file.dataset.keywords + ' ' + tags(file), file.firstElementChild);
    }
    for (const [id, keywords] of [
        ['finder', 'projects apps files browse'], ['about', 'bohdan profile experience swift skills'],
        ['settings', 'theme wallpaper appearance accent color clock motion preferences'],
        ['contact', 'email linkedin message'], ['playground', 'games arcade']
    ]) {
        const dockButton = document.querySelector('.dock [data-window="' + id + '"]');
        const trigger = dockButton || menu.querySelector('[data-window="' + id + '"]');
        add(byId(id).getAttribute('aria-label'), 'Portfolio', trigger, keywords, dockButton?.querySelector('.tile'));
    }
    add('View CV', 'Document', document.querySelector('.cv-link'), 'resume résumé print pdf');
    add('GitHub', 'Profile', document.querySelector('.dock a'), 'source code repositories', document.querySelector('.dock .git'));
    add('LinkedIn', 'Profile', byId('contact').querySelector('a[href*="linkedin.com"][target]'), 'connect');
    for (const game of byId('playground').querySelectorAll('[data-window]')) {
        add(game.querySelector('strong').textContent, 'Game', game, 'play', game.querySelector('img'));
    }

    let matches = [];
    let selection = -1;
    function select(index) {
        if (!matches.length) return;
        results.children[selection]?.setAttribute('aria-selected', 'false');
        selection = (index + matches.length) % matches.length;
        const current = results.children[selection];
        current.setAttribute('aria-selected', 'true');
        search.setAttribute('aria-activedescendant', current.id);
        current.scrollIntoView({ block: 'nearest' });
    }
    function updateSearch() {
        const words = queryWords(search.value);
        matches = commands.filter(cmd => words.every(word => cmd.text.includes(word)));
        const rank = cmd => cmd.label.toLowerCase().startsWith(words[0]) ? 0 : 1;
        matches.sort((a, b) => rank(a) - rank(b));
        results.replaceChildren();
        selection = -1;
        search.removeAttribute('aria-activedescendant');
        byId('search-empty').hidden = matches.length > 0;
        for (const [index, cmd] of matches.entries()) {
            const row = document.createElement('div');
            row.id = 'result-' + index;
            row.setAttribute('role', 'option');
            row.setAttribute('aria-selected', 'false');
            const icon = cmd.icon?.cloneNode(true) || document.createElement('span');
            // The folder already references a gradient defined in the Dock.
            icon.querySelector('defs')?.remove();
            if (!cmd.icon) {
                icon.className = 'shortcut-icon';
                icon.setAttribute('aria-hidden', 'true');
                icon.textContent = { Portfolio: '⚙︎', Document: 'CV', Profile: '↗' }[cmd.category];
            }
            const kind = document.createElement('small');
            kind.textContent = cmd.category;
            row.append(icon, document.createTextNode(cmd.label), kind);
            row.addEventListener('click', () => run(cmd));
            results.append(row);
        }
        select(0);
    }
    function run(cmd) {
        if (!cmd) return;
        spotlight.close();
        cmd.trigger.click();
    }
    function openSearch() {
        if (spotlight.open) {
            spotlight.close();
            return;
        }
        if (!menu.hidden) {
            setMenu(false);
            toggle.focus();
        }
        search.value = '';
        spotlight.showModal();
        updateSearch();
        search.focus();
    }
    for (const btn of document.querySelectorAll('[data-search]')) {
        btn.setAttribute('aria-haspopup', 'dialog');
        btn.setAttribute('aria-controls', 'spotlight');
        btn.addEventListener('click', openSearch);
    }
    byId('dismiss-search').addEventListener('click', () => spotlight.close());
    search.addEventListener('input', updateSearch);
    search.addEventListener('keydown', e => {
        if (e.isComposing) return;
        if (e.key === 'Enter') run(matches[selection]);
        else if (e.key === 'ArrowDown') select(selection + 1);
        else if (e.key === 'ArrowUp') select(selection - 1);
        else return;
        e.preventDefault();
    });
    document.addEventListener('keydown', e => {
        if (e.isComposing) return;
        if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && (e.code === 'KeyK' || e.key.toLowerCase() === 'k')) {
            e.preventDefault();
            if (!e.repeat) openSearch();
        } else if (e.key === 'Escape' && !menu.hidden) {
            e.preventDefault();
            setMenu(false);
            toggle.focus();
        }
    });
    byId('menubar').hidden = false;
})();
