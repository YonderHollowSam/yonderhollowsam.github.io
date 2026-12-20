(() => {
  const root = document.querySelector('.home-scroll');
  if (!root) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const intro = root.querySelector('.home-intro');
  const cpu = root.querySelector('.cpu-architecture');
  const chapters = [...root.querySelectorAll('[data-chapter]')].map(section => {
    const canvas = section.querySelector('canvas[data-atmosphere]');
    return {
      section, name: section.dataset.chapter, scene: section.querySelector('.chapter-scene'),
      art: section.querySelector('.chapter-art'),
      field: canvas && { canvas, kind: canvas.dataset.atmosphere, active: false, time: 0 }
    };
  });
  let pending = 0;
  let leaving = false;
  let layoutDirty = true;
  let scrollDirty = true;
  let lastFrame = 0;
  let routesPerSide = 0;

  const clamp = n => Math.max(0, Math.min(1, n));
  function ease(value, start = 0, end = 1) {
    const t = clamp((value - start) / (end - start));
    return t * t * (3 - 2 * t);
  }
  function set(style, name, value) {
    const next = value.toFixed(4);
    if (style.getPropertyValue(name) !== next) style.setProperty(name, next);
  }

  // Stagger conduction around the package. Only the highlights animate.
  function arrangeSignals(count) {
    if (count === routesPerSide) return;
    routesPerSide = count;
    for (let side = 0; side < 4; side++) {
      const group = cpu.querySelectorAll('.cpu-io-signals [data-pin-side="' + side + '"]');
      const chosen = new Map();
      for (let i = 0; i < count; i++) {
        const lane = Math.floor((i + Math.random()) * group.length / count);
        chosen.set(lane, i);
      }
      group.forEach((line, lane) => {
        line.classList.toggle('is-energized', chosen.has(lane));
        if (!chosen.has(lane)) return;
        const order = chosen.get(lane);
        const duration = 3.2 + .24 * side;
        line.style.setProperty('--flow-time', duration + 's');
        line.style.setProperty('--phase', -(order + side / 4) * duration / count + 's');
        line.style.setProperty('--conduct-opacity', (.53 + .18 * Math.random()).toFixed(2));
      });
    }
    cpu.querySelectorAll('.cpu-internal-signals path').forEach((path, index) => {
      path.style.setProperty('--flow-time', '3s');
      path.style.setProperty('--phase', (index * .43 - 3) + 's');
    });
  }
  // Keep changing properties on the affected parts. Inheriting eight changing
  // custom properties through the whole SVG forces redundant style work.
  const diagram = cpu.querySelector('.cpu-diagram');
  const traces = cpu.querySelector('.cpu-traces');
  const cover = cpu.querySelector('.cpu-cover-label');
  const fetchStage = cpu.querySelector('.cpu-fetch');
  const executeStage = cpu.querySelector('.cpu-execute');
  const details = cpu.querySelectorAll('.cpu-details');
  const bus = cpu.querySelectorAll('.cpu-bus, .cpu-control-path, .cpu-junctions');
  const tracks = cpu.querySelector('.cpu-datapath');
  const arrow = cpu.querySelector('#cpu-arrow path');
  const signals = cpu.querySelectorAll('.cpu-signals');

  function fade(element, opacity) {
    const next = String(+opacity.toFixed(4));
    if (element.style.opacity !== next) element.style.opacity = next;
  }
  function stage(element, progress) {
    fade(element, progress);
    element.style.transform = 'translateY(' + ((1 - progress) * 12).toFixed(3) + 'px)';
  }
  function revealCpu(t) {
    const scale = .52 + .48 * ease(t, 0, .56);
    diagram.style.transform = 'scale(' + scale.toFixed(5) + ')';
    fade(traces, .2 + .52 * ease(t, .08, .49));
    fade(cover, 1 - ease(t, .25, .38));
    stage(fetchStage, ease(t, .36, .52));
    stage(executeStage, ease(t, .42, .59));
    const detail = ease(t, .53, .73);
    const connected = ease(t, .61, .88);
    const live = ease(t, .73, 1);
    for (const node of details) fade(node, detail);
    for (const node of bus) fade(node, connected);
    for (const node of signals) fade(node, live);
    tracks.style.strokeDashoffset = ((1 - connected) * 100).toFixed(3);
    fade(arrow, clamp((connected - .92) * 12.5));
  }

  // Rasterize the two faces of a petal and each ember temperature only once.
  // The animation loop then needs one small textured draw per visible particle.
  function makeSprite(kind, color) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 48;
    const ctx = canvas.getContext('2d');
    ctx.translate(24, 24);
    if (kind === 'embers') {
      const heat = ctx.createRadialGradient(0, 0, 0, 0, 0, 23);
      heat.addColorStop(0, color);
      heat.addColorStop(.22, color + '66');
      heat.addColorStop(1, '#fa481000');
      ctx.fillStyle = heat;
      ctx.fillRect(-24, -24, 48, 48);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.quadraticCurveTo(7, -5, -1, 15);
      ctx.quadraticCurveTo(-5, -3, 0, -12);
      ctx.fill();
    } else {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, 22);
      ctx.bezierCurveTo(-17, 9, -20, -14, -4, -20);
      ctx.lineTo(0, -14);
      ctx.lineTo(5, -21);
      ctx.bezierCurveTo(20, -15, 13, 14, 0, 22);
      ctx.fill();
      ctx.fillStyle = '#d96e9d66';
      ctx.beginPath();
      ctx.moveTo(0, 22);
      ctx.quadraticCurveTo(-7, 8, 0, -14);
      ctx.quadraticCurveTo(3, 5, 0, 22);
      ctx.fill();
    }
    return canvas;
  }
  function stamp(field, sprite, x, y, angle, width, height, opacity) {
    if (opacity < .02) return;
    const {context, ratio} = field;
    const cos = Math.cos(angle) * ratio, sin = Math.sin(angle) * ratio;
    context.setTransform(cos, sin, -sin, cos, x * ratio, y * ratio);
    context.globalAlpha = opacity;
    context.drawImage(sprite, -width / 2, -height / 2, width, height);
  }

  // Coordinates are fractions of the displayed artwork. Each plume has its own
  // width, direction and heat, so the fire stays near the blade and flame edges.
  const plumes = [
    [.15, .41, .26, .17, -.09],
    [.24, .72, .59, .06, .04],
    [.56, .80, .19, .10, .10]
  ];
  function kindle(particle, initial) {
    const [x, y, width, height, drift] = plumes[Math.floor(Math.random() * plumes.length)];
    particle.x = x + width * Math.random();
    particle.y = y + height * Math.random();
    particle.drift = drift + (Math.random() - .5) * .1;
    particle.lift = .24 + Math.random() * .53;
    particle.life = 1.45 + Math.random() * 2.45;
    particle.age = initial ? Math.random() * particle.life : 0;
    particle.phase = Math.random() * Math.PI * 2;
    particle.size = 1.10 + Math.random() ** 2 * 2.15;
    return particle;
  }
  function drawEmbers(field, dt) {
    const { origin, sprites } = field;
    const unit = .80 + clamp(origin.width / 740) * .34;
    for (const p of field.particles) {
      p.age += dt;
      if (p.age >= p.life) kindle(p, false);
      const t = p.age / p.life;
      const wind = Math.sin(p.phase + p.age * 3.1);
      const x = origin.x + origin.width * (p.x + t * (p.drift + wind * .036));
      const y = origin.y + origin.height * (p.y - p.lift * t * (1.34 - .34 * t));
      const r = unit * p.size * (1 - .45 * t);
      const alpha = ease(t, 0, .11) * (1 - ease(t, .32, 1)) * (.89 + .11 * wind);
      const sprite = sprites[t < .30 ? 0 : t < .61 ? 1 : 2];
      stamp(field, sprite, x, y, p.drift * 2 + wind * .43, r * 6, r * (6 + p.lift * 3), alpha);
    }
  }
  function petal(width, height) {
    const depth = Math.random();
    return {
      x: Math.random() * width, y: Math.random() * height, depth,
      speed: (22 + 34 * depth) * (.86 + .28 * Math.random()),
      radius: (2.6 + 4.9 * depth) * (width < 700 ? .82 : 1),
      phase: Math.random() * Math.PI * 2, angle: Math.random() * Math.PI * 2,
      turn: (.65 + Math.random()) * (Math.random() < .5 ? -1 : 1)
    };
  }
  function drawPetals(field, dt) {
    const { sprites, width, height, time } = field;
    const breeze = 9 + Math.sin(time * .56) * 12;
    for (const p of field.particles) {
      const sway = Math.sin(time * 1.37 + p.phase);
      const tilt = Math.cos(p.angle + time * p.turn);
      p.y += p.speed * (1 + .15 * sway) * dt;
      p.x += (breeze + sway * 21) * (.65 + p.depth * .6) * dt;
      if (p.y > height + 12) { p.y = -12; p.x = Math.random() * width; }
      if (p.x > width + 12) p.x = -12;
      if (p.x < -12) p.x = width + 12;
      const roll = p.phase + time * p.turn * .43 + .53 * sway;
      const widthScale = .14 + .86 * Math.abs(tilt);
      const size = 2.6 * p.radius;
      stamp(field, sprites[tilt > 0 ? 0 : 1], p.x, p.y, roll, size * widthScale, size, .4 + .46 * p.depth);
    }
  }
  // Bound the ember texture to the union of the three plumes, including drift,
  // the maximum rise and a sprite margin. Petals still span the entire scene.
  function sizeField(field, scene, art) {
    const embers = field.kind === 'embers';
    const x = art.left - scene.left, y = art.top - scene.top;
    const left = embers ? Math.max(0, Math.floor(x - .04 * art.width - 18)) : 0;
    const top = embers ? Math.max(0, Math.floor(y - .37 * art.height - 18)) : 0;
    const right = embers ? Math.min(scene.width, Math.ceil(x + .95 * art.width + 18)) : scene.width;
    const bottom = embers ? Math.min(scene.height, Math.ceil(y + .90 * art.height + 18)) : scene.height;
    const width = right - left, height = bottom - top;
    field.origin = { x: x - left, y: y - top, width: art.width, height: art.height };
    const small = scene.width < 700;
    const ratio = Math.min(devicePixelRatio || 1, 1.25, Math.sqrt(1440000 / (width * height)));
    if (embers) Object.assign(field.canvas.style, {
      left: left + 'px', top: top + 'px', width: width + 'px', height: height + 'px'
    });
    if (field.width === width && field.height === height && field.fullRatio === ratio && field.small === small) return;
    Object.assign(field, { width, height, fullRatio: ratio, small });
    resizeBuffer(field, ratio);
    if (!field.sprites) {
      const colors = embers ? ['#ffdc93', '#ff9237', '#ed541d'] : ['#ffdae8', '#f29dbe'];
      field.sprites = colors.map(color => makeSprite(field.kind, color));
    }
    field.particles = embers
      ? Array.from({length: small ? 36 : 64}, () => kindle({}, true))
      : Array.from({length: small ? 18 : 32}, () => petal(width, height));
  }

  function resizeBuffer(field, ratio) {
    field.ratio = ratio;
    field.canvas.width = Math.round(field.width * ratio);
    field.canvas.height = Math.round(field.height * ratio);
    field.samples = field.slow = field.stable = 0;
  }

  // Ignore isolated stalls. Only scale the transparent atmosphere texture under
  // sustained pressure. Resize before drawing so particles keep their positions.
  function adaptBuffer(field, dt) {
    if (!dt) return;
    if (field.ratio < field.fullRatio) {
      field.stable = dt < .020 ? field.stable + 1 : 0;
      if (field.stable >= 180) resizeBuffer(field, field.fullRatio);
      return;
    }
    if (dt > .025) field.slow++;
    if (++field.samples < 36) return;
    if (field.slow >= 12) resizeBuffer(field, field.fullRatio * .8);
    field.samples = field.slow = 0;
  }

  function releaseField(field) {
    if (!field?.width) return;
    field.canvas.width = field.canvas.height = 1;
    field.width = field.height = 0;
    field.particles = null;
  }

  function prepare(c) {
    if (c.prepared) return;
    c.prepared = true;
    c.section.classList.add('is-prepared');
    const image = c.art.querySelector('img');
    if (image) {
      image.loading = 'eager';
      // Ask for decoding in the approach window. Native images remain the fallback.
      image.decode?.().catch(() => {});
    }
  }

  // These chapters have fixed viewport-based spans. Cache their document
  // positions on resize and derive sticky exit from the section bottom.
  function updateScenes() {
    const still = reduced.matches;
    const viewport = innerHeight;
    const scroll = window.scrollY;
    const small = innerWidth < 700;
    if (layoutDirty) {
      for (const c of chapters) {
        const rect = c.section.getBoundingClientRect();
        c.top = rect.top + scroll;
        c.bottom = rect.bottom + scroll;
        c.sceneHeight = c.scene.getBoundingClientRect().height;
        c.span = viewport + .8 * Math.max(0, rect.height - c.sceneHeight);
      }
    }
    for (const c of chapters) {
      const top = c.top - scroll, bottom = c.bottom - scroll;
      const arrival = clamp((viewport - top) / c.span);
      const exit = c.name === 'anime' ? 1 : clamp(bottom / c.sceneHeight);
      c.t = still ? 1 : arrival * exit;
      c.visible = !still && bottom > 0 && top < viewport;
      c.near = bottom > -viewport && top < 2.5 * viewport;
      c.strength = c.name === 'games' ? ease(c.t, .36, .79) : ease(c.t, .26, .65);
      if (c.field && c.visible && c.strength > 0 && (!c.field.active || layoutDirty)) {
        c.bounds = c.scene.getBoundingClientRect();
        c.artBounds = c.art.getBoundingClientRect();
      }
    }
    if (!still && layoutDirty) arrangeSignals(small ? 4 : 6);
    intro.classList.toggle('is-visible', !still && scroll < chapters[0].top);
    for (const c of chapters) {
      const { section, name, t, field } = c;
      if (!c.prepared && c.near && (scroll > 0 || c.visible)) prepare(c);
      if (!c.near || still) releaseField(field);
      if (!layoutDirty && c.lastT === t && c.lastVisible === c.visible) continue;
      c.lastT = t;
      c.lastVisible = c.visible;
      section.classList.toggle('is-current', c.visible);
      if (name === 'academic') {
        section.classList.toggle('is-scaling', c.visible && t < .56);
        section.classList.toggle('is-conducting', c.visible && t > .73);
        revealCpu(t);
        continue;
      }
      section.classList.toggle('is-revealing', c.visible && t < 1);
      if (name === 'games') set(section.style, '--reveal', ease(t));
      if (name === 'anime') {
        section.classList.toggle('is-complete', t === 1);
        set(c.art.style, '--panel-ink', ease(t, .07, .40));
        set(c.art.style, '--left-offset', 1 - ease(t, .04, .94));
        set(c.art.style, '--center-offset', 1 - ease(t, 0, .83));
        set(c.art.style, '--right-offset', 1 - ease(t, .09, 1));
      }
      if (!field) continue;
      set(field.canvas.style, '--strength', c.strength);
      if (c.bounds) {
        field.context ??= field.canvas.getContext('2d');
        if (field.context) sizeField(field, c.bounds, c.artBounds);
        c.bounds = c.artBounds = null;
      }
      field.active = Boolean(c.visible && c.strength > 0 && field.context);
    }
    layoutDirty = scrollDirty = false;
  }

  // A single clock keeps scroll geometry and atmosphere in the same paint.
  // Integrate by elapsed time so high refresh displays do not accelerate particles.
  function paint(now) {
    pending = 0;
    if (leaving || document.hidden) return;
    if (scrollDirty) updateScenes();
    const dt = lastFrame ? Math.min(.05, (now - lastFrame) / 1000) : 0;
    let moving = false;
    for (const {field} of chapters) {
      if (!field?.active) continue;
      moving = true;
      adaptBuffer(field, dt);
      field.time += dt;
      field.context.setTransform(1, 0, 0, 1, 0, 0);
      field.context.clearRect(0, 0, field.canvas.width, field.canvas.height);
      if (field.kind === 'embers') drawEmbers(field, dt);
      else drawPetals(field, dt);
    }
    lastFrame = moving ? now : 0;
    if (moving) pending = requestAnimationFrame(paint);
  }
  function queue() {
    scrollDirty = true;
    if (!pending && !leaving && !document.hidden) pending = requestAnimationFrame(paint);
  }
  function resize() {
    layoutDirty = true;
    queue();
  }
  function stop() {
    cancelAnimationFrame(pending);
    pending = lastFrame = 0;
    root.classList.add('is-idle');
    intro.classList.remove('is-visible');
  }
  function resume() {
    root.classList.remove('is-idle');
    root.dataset.scrollEffects = reduced.matches ? 'off' : 'on';
    resize();
  }
  // Start the first texture on intent without intercepting the native input.
  const prime = () => prepare(chapters[0]);
  window.addEventListener('wheel', prime, {passive: true, once: true});
  window.addEventListener('touchstart', prime, {passive: true, once: true});
  root.addEventListener('focusin', event => {
    const chapter = chapters.find(c => c.section.contains(event.target));
    if (chapter) prepare(chapter);
  });
  window.addEventListener('scroll', queue, {passive: true});
  window.addEventListener('resize', resize, {passive: true});
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : resume());
  reduced.addEventListener('change', resume);
  for (const event of ['pageswap', 'pagehide']) {
    window.addEventListener(event, () => { leaving = true; stop(); });
  }
  window.addEventListener('pageshow', () => { leaving = false; resume(); });
  resume();
})();
