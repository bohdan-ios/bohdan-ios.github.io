(function () {
    'use strict';

    var container = document.getElementById('bugSquasherGame');
    var gameActive = false;
    var score = 0;
    var timeLeft = 30;
    var paused = false;
    var pending = new Set();

    var ERROR_MESSAGES = [
        'EXC_BAD_ACCESS',
        'Thread 1: Fatal error',
        'Unresolved identifier',
        'Type mismatch',
        'Index out of range',
        'Unexpectedly found nil',
        'Missing return',
        'Cannot convert',
        'Ambiguous reference',
        'Segmentation fault',
        'Use of unresolved',
        'Build input file not found',
        'No such module',
        'cannot assign to let',
        'Missing argument'
    ];

    var FEATURE_MESSAGES = [
        'It\'s a Feature™',
        'Works as intended',
        'By design',
        'Won\'t fix'
    ];

    function createUI() {
        stopGame();
        score = 0;
        timeLeft = 30;
        container.innerHTML =
            '<div class="bs-hud">' +
            '<div class="bs-score">Score: <span id="bsScore" aria-live="polite">0</span></div>' +
            '<div class="bs-timer">⏱ <span id="bsTimer">30</span>s</div></div>' +
            '<div class="bs-game-area" id="bsGameArea" role="group" tabindex="-1" ' +
            'aria-label="Press a bug’s number to squash it. Avoid butterflies."></div>' +
            '<div class="bs-overlay" id="bsOverlay"><div class="bs-overlay-content">' +
            '<div class="bs-overlay-emoji" aria-hidden="true">🐛</div>' +
            '<h3>Bug Squasher</h3>' +
            '<p>Xcode Debug Console</p>' +
            '<p class="bs-hint">Tap a bug or press its number.<br>Avoid 🦋 features. Score 10 in 30 seconds.</p>' +
            '<button class="bs-start-btn" id="bsStartBtn" type="button">▶ Build &amp; Run</button>' +
            '</div></div>';
        var area = document.getElementById('bsGameArea');
        area.addEventListener('keydown', function (e) {
            if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || !/^[1-5]$/.test(e.key)) return;
            var target = area.querySelector('[data-key="' + e.key + '"]');
            if (target) target.click();
        });
        enableStart(true);
    }

    function enableStart(focused) {
        var start = document.getElementById('bsStartBtn');
        start.addEventListener('click', startGame, { once: true });
        if (focused) {
            start.focus({ preventScroll: true });
        }
    }

    // Each pending callback keeps its remaining time while the window is minimized.
    function arm(task) {
        task.started = performance.now();
        task.id = setTimeout(function () {
            pending.delete(task);
            task.run();
        }, task.remaining);
    }

    function schedule(run, remaining) {
        var task = { run: run, remaining: remaining };
        pending.add(task);
        arm(task);
    }

    function pause() {
        if (!gameActive || paused) return;
        paused = true;
        container.classList.add('bs-paused');
        var now = performance.now();
        pending.forEach(function (task) {
            clearTimeout(task.id);
            task.remaining = Math.max(0, task.remaining - (now - task.started));
        });
    }

    function resume() {
        if (!gameActive) {
            document.getElementById('bsStartBtn')?.focus({ preventScroll: true });
            return;
        }
        if (!paused) return;
        paused = false;
        container.classList.remove('bs-paused');
        pending.forEach(arm);
        document.getElementById('bsGameArea').focus({ preventScroll: true });
    }

    function removeLater(el, delay) {
        schedule(function () {
            if (el === document.activeElement) el.parentElement.focus({ preventScroll: true });
            el.remove();
        }, delay);
    }

    function startGame() {
        score = 0;
        timeLeft = 30;
        gameActive = true;
        document.getElementById('bsOverlay').hidden = true;
        document.getElementById('bsScore').textContent = '0';
        document.getElementById('bsTimer').textContent = '30';
        document.getElementById('bsGameArea').focus({ preventScroll: true });
        spawnBug();
        schedule(countdown, 1000);
    }

    function countdown() {
        timeLeft--;
        document.getElementById('bsTimer').textContent = timeLeft;
        if (timeLeft <= 0) endGame();
        else schedule(countdown, 1000);
    }

    function spawnBug() {
        schedule(spawnBug, 900);
        var area = document.getElementById('bsGameArea');
        var key = 1;
        while (area.querySelector('[data-key="' + key + '"]')) key++;
        if (key > 5) return;
        var isFeature = Math.random() < 0.15;
        var labels = isFeature ? FEATURE_MESSAGES : ERROR_MESSAGES;
        var label = labels[Math.floor(Math.random() * labels.length)];
        var bug = document.createElement('button');
        bug.type = 'button';
        bug.className = isFeature ? 'bs-bug bs-feature' : 'bs-bug';
        bug.dataset.key = key;
        bug.setAttribute('aria-keyshortcuts', String(key));
        bug.setAttribute('aria-label', (isFeature ? 'Feature ' : 'Bug ') + key + ', ' + label);
        bug.innerHTML = '<kbd>' + key + '</kbd>' +
            '<span class="bs-bug-emoji">' + (isFeature ? '🦋' : '🐛') + '</span>' +
            '<span class="bs-bug-label">' + label + '</span>';

        // Try to leave room for neighboring targets on a narrow display.
        var others = area.querySelectorAll('.bs-bug:not(:disabled)');
        var x, y;
        for (var attempt = 0; attempt < 10; attempt++) {
            x = Math.random();
            y = Math.random();
            var overlaps = Array.from(others).some(function (other) {
                return Math.abs(x * (area.clientWidth - other.offsetWidth) - other.offsetLeft) < other.offsetWidth &&
                    Math.abs(y * (area.clientHeight - other.offsetHeight) - other.offsetTop) < other.offsetHeight;
            });
            if (!overlaps) break;
        }
        var angle = Math.random() * Math.PI * 2;
        var travel = Math.min(60, area.clientHeight * .12, area.clientWidth * .1);
        bug.style.setProperty('--x', x);
        bug.style.setProperty('--y', y);
        bug.style.setProperty('--dx', Math.cos(angle) * travel + 'px');
        bug.style.setProperty('--dy', Math.sin(angle) * travel + 'px');
        bug.addEventListener('click', function () {
            if (!gameActive || paused || bug.disabled) return;
            if (document.activeElement === bug) area.focus({ preventScroll: true });
            bug.disabled = true;
            bug.classList.add('bs-squashed');
            score += isFeature ? -3 : 1;
            document.getElementById('bsScore').textContent = score;
            var float = document.createElement('div');
            float.className = 'bs-float-text';
            float.textContent = isFeature ? '−3 🦋' : '+1 ✅';
            float.style.color = isFeature ? '#ff8585' : '#62ff85';
            float.style.left = bug.offsetLeft + 'px';
            float.style.top = (bug.offsetTop + 20) + 'px';
            area.appendChild(float);
            removeLater(float, 800);
        });
        area.appendChild(bug);
        removeLater(bug, 3500);
    }

    function endGame() {
        var focused = container.contains(document.activeElement);
        stopGame();

        var overlay = document.getElementById('bsOverlay');
        var success = score >= 10;
        overlay.innerHTML =
            '<div class="bs-overlay-content">' +
            '<div class="bs-overlay-emoji">' + (success ? '✅' : '❌') + '</div>' +
            '<h3>' + (success ? 'Build Succeeded' : 'Build Failed') + '</h3>' +
            '<p class="bs-final-score">Score: ' + score + '</p>' +
            '<p class="bs-hint">' + (success
                ? '"Shipped with zero known bugs!" (for now...)'
                : '"Too many bugs shipped to production 💀"') + '</p>' +
            '<button class="bs-start-btn" id="bsStartBtn" type="button">⟳ Rebuild</button>' +
            '</div>';
        overlay.hidden = false;
        enableStart(focused);
    }

    function stopGame() {
        gameActive = false;
        paused = false;
        container.classList.remove('bs-paused');
        pending.forEach(function (task) { clearTimeout(task.id); });
        pending.clear();
        var area = document.getElementById('bsGameArea');
        if (area) area.replaceChildren();
    }

    window.BugSquasher = { start: createUI, stop: stopGame, pause: pause, resume: resume };

    // Expose render_game_to_text for testing
    window.render_game_to_text_bug_squasher = function () {
        return JSON.stringify({
            mode: paused ? 'paused' : gameActive ? 'playing' : 'idle',
            score: score,
            timeLeft: timeLeft,
            bugsOnScreen: document.querySelectorAll('.bs-bug:not(.bs-squashed)').length
        });
    };
})();
