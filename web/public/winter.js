/* Seasonal snowfall and a small snowball-building easter egg. */
(function () {
  'use strict';
  const root = document.documentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const winterWindow = (() => {
    const now = new Date();
    return (now.getMonth() === 11 && now.getDate() >= 24) || (now.getMonth() === 0 && now.getDate() <= 3);
  })();
  const en = document.documentElement.lang === 'en';
  const copy = en ? {
    launcher: 'Snow play', aria: 'Open New Year snow play', panel: 'New Year snow play', kicker: 'A little winter magic', title: 'Snow day', close: 'Close snow play',
    season: 'New Year theme', inSeason: 'The seasonal theme is on by default from 24 December through 3 January.',
    outSeason: 'The New Year theme returns by default from 24 December through 3 January.', game: 'Build a snowman', start: 'Start rolling', cancel: 'Cancel rolling', reset: 'Clear snowman',
    off: 'Turn on the snow, then roll snowballs.', autoOn: 'Snow is falling! Drag across the page to gather a snowball.',
    instructions: (n) => `Drag around the page to roll a ball. Gather about ${n}px of snow, then release.`,
    canceled: 'Rolling cancelled. You can start again whenever you like.',
    count: (n) => `${n} of 3 snowballs placed. Start rolling the next one.`,
    short: (n) => `A little more rolling needed. Gather ${n}px of snow and try again.`,
    base: 'Base placed! Roll a medium ball and release it on the snowman.', middle: 'Middle placed! One small ball for the head.', complete: 'Snowman complete! Nice work. Clear it to start another.', cleared: 'Snowman cleared. Roll three new snowballs!',
    tip: 'Drag across the page to gather snow. Release to place each ball; build three to finish.',
  } : {
    launcher: 'Снежная игра', aria: 'Открыть новогоднюю снежную игру', panel: 'Новогодняя снежная игра', kicker: 'Немного зимнего волшебства', title: 'Снежный день', close: 'Закрыть снежную игру',
    season: 'Новогодняя тема', inSeason: 'Новогодняя тема включается по умолчанию с 24 декабря по 3 января.',
    outSeason: 'Новогодняя тема будет включаться по умолчанию с 24 декабря по 3 января.', game: 'Построй снеговика', start: 'Катать снежок', cancel: 'Отменить', reset: 'Убрать снеговика',
    off: 'Включи снег и скатай снежные шары.', autoOn: 'Снег пошёл! Проведи по странице, чтобы скатать снежок.',
    instructions: (n) => `Води по странице, собирая снег. Накопи примерно ${n} px и отпусти.`,
    canceled: 'Катание отменено. Можно начать снова в любой момент.',
    count: (n) => `Скатано ${n} из 3 снежков. Катай следующий.`,
    short: (n) => `Покатай ещё немного: нужно собрать примерно ${n} px снега.`,
    base: 'Основание готово! Скатай снежок поменьше и отпусти на снеговике.', middle: 'Туловище готово! Остался небольшой снежок для головы.', complete: 'Снеговик готов! Отличная работа. Очисти его, чтобы начать заново.', cleared: 'Снеговик убран. Можно скатать нового!',
    tip: 'Зажми и веди по странице, собирая снег. Отпусти, чтобы поставить шар; нужно три.',
  };

  const launcher = document.createElement('button');
  launcher.className = 'winter-launcher';
  launcher.type = 'button';
  launcher.setAttribute('aria-expanded', 'false');
  launcher.setAttribute('aria-controls', 'winter-panel');
  launcher.setAttribute('aria-label', copy.aria);
  launcher.innerHTML = `<span aria-hidden="true">❄</span><span class="winter-launcher-label">${copy.launcher}</span>`;

  const panel = document.createElement('section');
  panel.className = 'winter-panel';
  panel.id = 'winter-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', copy.panel);
  panel.innerHTML = `
    <div class="winter-panel-head"><div><span class="winter-kicker">${copy.kicker}</span><h2>${copy.title}</h2></div><button class="winter-close" type="button" aria-label="${copy.close}">×</button></div>
    <label class="winter-switch"><input type="checkbox" class="winter-enable"><span class="winter-switch-track" aria-hidden="true"></span><span>${copy.season}</span></label>
    <p class="winter-help">${winterWindow ? copy.inSeason : copy.outSeason}</p>
    <div class="winter-game"><span class="winter-game-icon" aria-hidden="true">⛄</span><div><b>${copy.game}</b><p class="winter-game-status" aria-live="polite">${copy.off}</p></div></div>
    <div class="winter-actions"><button class="btn primary winter-roll" type="button">${copy.start}</button><button class="btn winter-reset" type="button">${copy.reset}</button></div>
    <p class="winter-tip">${copy.tip}</p>`;
  document.body.append(launcher, panel);

  const toggle = panel.querySelector('.winter-enable');
  const status = panel.querySelector('.winter-game-status');
  const rollButton = panel.querySelector('.winter-roll');
  const gameIcon = panel.querySelector('.winter-game-icon');
  const snowLayers = new Map();
  let enabled = root.getAttribute('data-winter') === 'on';
  let rollingMode = false;
  let gathering = false;
  let pointer = { x: 0, y: 0 };
  let lastPointer = null;
  let currentRadius = 0;
  let flakes = [];
  let snowmanParts = 0;
  let snowman = null;
  let snowball = null;
  let canvas = null;
  let ctx = null;
  let raf = 0;
  let lastFrame = 0;
  let spawnBudget = 0;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let cardCache = [];
  let lastCardScan = 0;
  let tractorTimer = 0;
  let staticSnowLaid = false;

  function updateTheme(value, persist) {
    enabled = Boolean(value);
    root.setAttribute('data-winter', enabled ? 'on' : 'off');
    toggle.checked = enabled;
    if (persist) {
      try { localStorage.setItem('deix-winter-theme', enabled ? 'on' : 'off'); } catch { /* optional */ }
    }
    if (enabled) startSnow();
    else stopSnow();
  }

  function openPanel() {
    panel.hidden = false;
    launcher.setAttribute('aria-expanded', 'true');
    panel.querySelector('.winter-close').focus();
  }
  function closePanel() {
    panel.hidden = true;
    launcher.setAttribute('aria-expanded', 'false');
    launcher.focus();
  }
  launcher.addEventListener('click', () => panel.hidden ? openPanel() : closePanel());
  panel.querySelector('.winter-close').addEventListener('click', closePanel);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !panel.hidden) closePanel();
  });
  toggle.checked = enabled;
  toggle.addEventListener('change', () => updateTheme(toggle.checked, true));

  function resize() {
    if (!canvas) return;
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cardCache = [];
  }

  function scanCards(now) {
    if (now - lastCardScan < 500 && cardCache.length) return;
    lastCardScan = now;
    cardCache = [...document.querySelectorAll('main .card, main .panel, main .stat, main .step, main .faq details, main .cta-band, main .desktop .win')]
      .filter((element) => element.getClientRects().length)
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return { element, left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
      })
      .filter((card) => card.bottom > -20 && card.top < height + 30);
  }

  function addCardSnow(card, amount) {
    let layer = snowLayers.get(card);
    if (!layer || !layer.isConnected) {
      layer = document.createElement('span');
      layer.className = 'winter-snow-cap';
      layer.setAttribute('aria-hidden', 'true');
      card.append(layer);
      snowLayers.set(card, layer);
    }
    const depth = Math.min(30, Number(layer.dataset.depth || 0) + amount);
    layer.dataset.depth = String(depth);
    layer.style.setProperty('--snow-depth', `${depth}px`);
  }

  function clearCardSnow(card) {
    const layer = snowLayers.get(card);
    if (!layer) return;
    layer.classList.add('winter-clearing');
    window.setTimeout(() => layer.remove(), 500);
    snowLayers.delete(card);
  }

  function spawnFlake() {
    if (flakes.length >= (window.innerWidth < 600 ? 90 : 150)) return;
    flakes.push({
      x: Math.random() * width,
      y: -8 - Math.random() * 24,
      r: 1.2 + Math.random() * 2.6,
      vy: 24 + Math.random() * 46,
      vx: -10 + Math.random() * 20,
      sway: Math.random() * Math.PI * 2,
      phase: Math.random() * 5,
    });
  }

  function startSnow() {
    if (!enabled || raf || document.hidden) return;
    if (reducedMotion) {
      if (!staticSnowLaid) {
        document.querySelectorAll('main .card, main .panel, main .stat, main .step, main .faq details, main .cta-band').forEach((card) => addCardSnow(card, 8));
        staticSnowLaid = true;
      }
      return;
    }
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.className = 'winter-snowfall';
      canvas.setAttribute('aria-hidden', 'true');
      document.body.append(canvas);
      ctx = canvas.getContext('2d', { alpha: true });
      if (!ctx) { canvas.remove(); canvas = null; return; }
      resize();
      window.addEventListener('resize', resize, { passive: true });
      window.addEventListener('scroll', () => { cardCache = []; }, { passive: true });
    }
    lastFrame = performance.now();
    raf = requestAnimationFrame(frame);
    tractorTimer = window.setInterval(tryTractor, 28000);
  }

  function stopSnow() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    clearInterval(tractorTimer);
    tractorTimer = 0;
    if (canvas) {
      canvas.remove();
      canvas = null;
      ctx = null;
    }
    flakes = [];
    snowLayers.forEach((layer) => layer.remove());
    snowLayers.clear();
    staticSnowLaid = false;
    if (snowball) snowball.remove();
    snowball = null;
    rollingMode = gathering = false;
    root.classList.remove('winter-rolling-mode');
    rollButton.textContent = copy.start;
    rollButton.classList.remove('good');
    if (snowman) snowman.remove();
    snowman = null;
    snowmanParts = 0;
    gameIcon.textContent = '⛄';
    status.textContent = copy.off;
  }

  function frame(now) {
    raf = 0;
    if (!enabled || document.hidden || !ctx) return;
    const dt = Math.min(.04, Math.max(.001, (now - lastFrame) / 1000));
    lastFrame = now;
    spawnBudget += dt * (reducedMotion ? .35 : 1.15);
    while (spawnBudget >= 1) { spawnFlake(); spawnBudget -= 1; }
    scanCards(now);
    ctx.clearRect(0, 0, width, height);
    for (let i = flakes.length - 1; i >= 0; i -= 1) {
      const f = flakes[i];
      f.phase += dt;
      f.vy = Math.min(100, f.vy + 9 * dt);
      f.x += (f.vx + Math.sin(f.phase * 1.6 + f.sway) * 10) * dt;
      f.y += f.vy * dt;

      if (gathering && currentRadius > 0 && Math.hypot(f.x - pointer.x, f.y - pointer.y) < currentRadius + f.r + 2) {
        currentRadius = Math.min(64, currentRadius + .65);
        if (snowball) snowball.style.width = snowball.style.height = `${currentRadius * 2}px`;
        flakes.splice(i, 1);
        continue;
      }

      let landed = false;
      for (let c = 0; c < cardCache.length; c += 1) {
        const card = cardCache[c];
        if (f.x >= card.left && f.x <= card.right && f.y + f.r >= card.top && f.y - f.r < card.top + 5 && f.vy > 0) {
          addCardSnow(card.element, .35 + f.r * .28);
          flakes.splice(i, 1);
          landed = true;
          break;
        }
      }
      if (landed) continue;
      if (f.y > height + 12 || f.x < -20 || f.x > width + 20) { flakes.splice(i, 1); continue; }
      const opacity = .48 + Math.min(.42, f.vy / 180);
      ctx.beginPath();
      ctx.fillStyle = `rgba(255,255,255,${opacity})`;
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    raf = requestAnimationFrame(frame);
  }

  function tryTractor() {
    if (!enabled || snowLayers.size === 0 || Math.random() > .28) return;
    const covered = [...snowLayers.keys()].filter((card) => card.isConnected && snowLayers.get(card)?.isConnected);
    if (!covered.length) return;
    const card = covered[Math.floor(Math.random() * covered.length)];
    const rect = card.getBoundingClientRect();
    const tractor = document.createElement('span');
    tractor.className = 'winter-tractor';
    tractor.setAttribute('aria-hidden', 'true');
    tractor.textContent = '🚜';
    tractor.style.top = `${Math.max(8, Math.min(height - 46, rect.top - 34))}px`;
    tractor.style.left = '-56px';
    document.body.append(tractor);
    requestAnimationFrame(() => { tractor.style.left = `${Math.max(0, Math.min(width - 52, rect.left + rect.width / 2 - 26))}px`; });
    lastTractor = Date.now();
    window.setTimeout(() => { clearCardSnow(card); tractor.classList.add('winter-tractor-away'); }, reducedMotion ? 250 : 2100);
    window.setTimeout(() => tractor.remove(), reducedMotion ? 650 : 3400);
  }

  function beginRoll() {
    if (!enabled) {
      updateTheme(true, true);
      status.textContent = copy.autoOn;
    }
    rollingMode = !rollingMode;
    root.classList.toggle('winter-rolling-mode', rollingMode);
    gathering = false;
    if (snowball) snowball.remove();
    snowball = null;
    currentRadius = 0;
    rollButton.textContent = rollingMode ? copy.cancel : copy.start;
    rollButton.classList.toggle('good', rollingMode);
    if (rollingMode) {
      const needed = [34, 25, 18][snowmanParts] || 34;
      status.textContent = copy.instructions(needed);
    } else if (snowmanParts) status.textContent = copy.count(snowmanParts);
    else status.textContent = copy.canceled;
  }

  rollButton.addEventListener('click', beginRoll);
  panel.querySelector('.winter-reset').addEventListener('click', () => {
    if (snowman) snowman.remove();
    snowman = null;
    snowmanParts = 0;
    if (snowball) snowball.remove();
    snowball = null;
    rollingMode = gathering = false;
    root.classList.remove('winter-rolling-mode');
    currentRadius = 0;
    rollButton.textContent = copy.start;
    rollButton.classList.remove('good');
    gameIcon.textContent = '⛄';
    status.textContent = enabled ? copy.cleared : copy.off;
  });

  function onPointerDown(event) {
    if (!rollingMode || event.button > 0 || event.target.closest('.winter-panel, .winter-launcher, a, button, input, textarea, select, summary')) return;
    gathering = true;
    pointer = { x: event.clientX, y: event.clientY };
    lastPointer = pointer;
    currentRadius = 9;
    snowball = document.createElement('span');
    snowball.className = 'winter-rolling-ball';
    snowball.style.width = snowball.style.height = `${currentRadius * 2}px`;
    document.body.append(snowball);
    positionSnowball();
    event.preventDefault();
  }
  function positionSnowball() {
    if (!snowball) return;
    snowball.style.left = `${pointer.x - currentRadius}px`;
    snowball.style.top = `${pointer.y - currentRadius}px`;
  }
  function onPointerMove(event) {
    if (!gathering) return;
    pointer = { x: event.clientX, y: event.clientY };
    if (lastPointer) currentRadius = Math.min(64, currentRadius + Math.hypot(pointer.x - lastPointer.x, pointer.y - lastPointer.y) * .055);
    lastPointer = pointer;
    if (snowball) snowball.style.width = snowball.style.height = `${currentRadius * 2}px`;
    positionSnowball();
  }
  function onPointerUp() {
    if (!gathering) return;
    gathering = false;
    const required = [34, 25, 18][snowmanParts] || 34;
    if (currentRadius < required) {
      if (snowball) snowball.remove();
      snowball = null;
      status.textContent = copy.short(required);
      return;
    }
    if (snowball) snowball.remove();
    snowball = null;
    placeSnowball(pointer.x, pointer.y);
  }
  window.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  function placeSnowball(x, y) {
    if (!snowman) {
      snowman = document.createElement('div');
      snowman.className = 'winter-snowman parts-0';
      snowman.setAttribute('aria-hidden', 'true');
      const base = document.createElement('i'); base.className = 'snowman-ball snowman-base'; snowman.append(base);
      const middle = document.createElement('i'); middle.className = 'snowman-ball snowman-middle'; snowman.append(middle);
      const head = document.createElement('i'); head.className = 'snowman-ball snowman-head'; snowman.append(head);
      const eyes = document.createElement('i'); eyes.className = 'snowman-eyes'; snowman.append(eyes);
      const nose = document.createElement('i'); nose.className = 'snowman-nose'; snowman.append(nose);
      const scarf = document.createElement('i'); scarf.className = 'snowman-scarf'; snowman.append(scarf);
      const arms = document.createElement('i'); arms.className = 'snowman-arms'; snowman.append(arms);
      document.body.append(snowman);
    }
    if (snowmanParts === 0) {
      const boxWidth = 84;
      snowman.style.left = `${Math.max(4, Math.min(window.innerWidth - boxWidth - 4, x - boxWidth / 2))}px`;
      snowman.style.top = `${Math.max(72, Math.min(window.innerHeight - 150, y - 105))}px`;
    }
    snowmanParts += 1;
    snowman.className = `winter-snowman parts-${snowmanParts}`;
    if (snowmanParts === 1) {
      status.textContent = copy.base;
      gameIcon.textContent = '☃️';
    } else if (snowmanParts === 2) status.textContent = copy.middle;
    else {
      status.textContent = copy.complete;
      gameIcon.textContent = '⛄';
      rollingMode = false;
      root.classList.remove('winter-rolling-mode');
      rollButton.textContent = copy.start;
      rollButton.classList.remove('good');
    }
    currentRadius = 0;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      clearInterval(tractorTimer);
      tractorTimer = 0;
    } else if (enabled) startSnow();
  });

  if (enabled) startSnow();
})();
