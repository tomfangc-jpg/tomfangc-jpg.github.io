(() => {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const fields = new Map();
  const lightPalette = ['#326be4', '#6389ee', '#b778ab', '#f35d59', '#e7ab33'];
  const darkPalette = ['#6589ff', '#548af5', '#918aff', '#b4a6fa', '#dae5ff'];
  function colorRamp(colors) {
    const rgb = colors.map(color => [1, 3, 5].map(start => parseInt(color.slice(start, start + 2), 16)));
    return Array.from({ length: 128 }, (_, i) => {
      const position = i / 127 * (rgb.length - 1);
      const start = Math.min(rgb.length - 2, Math.floor(position));
      const blend = position - start;
      const channels = rgb[start].map((value, channel) =>
        Math.round(value + (rgb[start + 1][channel] - value) * blend));
      return `rgb(${channels.join(',')})`;
    });
  }
  const ramps = { light: colorRamp(lightPalette), dark: colorRamp(darkPalette) };
  let frame = 0;

  function seedField(width, height) {
    const spacing = width < 650 ? 28 : 33;
    const points = [];
    for (let row = 0; row < Math.ceil(height / spacing); row++) {
      for (let column = 0; column < Math.ceil(width / spacing); column++) {
        points.push({
          x: (column + .1 + Math.random() * .8) * spacing,
          y: (row + .1 + Math.random() * .8) * spacing,
          phase: Math.random() * Math.PI * 2,
          strength: Math.random(),
          response: 0,
          offsetX: 0,
          offsetY: 0,
        });
      }
    }
    return points;
  }

  function draw(field, time) {
    const { canvas, context, width, height, points, dark, pointer } = field;
    if (!width || !height) return;
    const dt = Math.min(.06, Math.max(0, (time - field.lastTime) / 1000));
    field.lastTime = time;
    const seconds = time * .001;
    const active = pointer.active && (!pointer.expires || time < pointer.expires);
    const bounds = active ? canvas.getBoundingClientRect() : null;
    const restingX = width * (field.centerX + .09 * Math.sin(seconds * .35));
    const restingY = height * (field.centerY + .10 * Math.cos(seconds * .28));
    const targetX = bounds?.width ? (pointer.x - bounds.left) * width / bounds.width : restingX;
    const targetY = bounds?.height ? (pointer.y - bounds.top) * height / bounds.height : restingY;
    // Two easing stages soften direction changes before the ring catches up.
    const aim = 1 - Math.exp(-dt * (active ? 8 : 3.4));
    const follow = 1 - Math.exp(-dt * (active ? 6.2 : 2.8));
    field.aimX += (targetX - field.aimX) * aim;
    field.aimY += (targetY - field.aimY) * aim;
    field.x += (field.aimX - field.x) * follow;
    field.y += (field.aimY - field.y) * follow;
    const span = Math.min(300, Math.max(65, Math.min(width, height) * .39));
    const breathe = 1 + .11 * Math.sin(seconds * 1.04) + .045 * Math.cos(seconds * 2.26);
    const radius = span * breathe;
    const centerX = field.x + span * (.082 * Math.sin(seconds * .83) + .038 * Math.cos(seconds * 1.42));
    const centerY = field.y + span * (.074 * Math.cos(seconds * .66) + .041 * Math.sin(seconds * 1.37));
    const band = span * (dark ? .26 : .21);
    const palette = dark ? ramps.dark : ramps.light;
    context.clearRect(0, 0, width, height);
    context.lineCap = 'round';

    for (const point of points) {
      const dx = point.x - centerX;
      const dy = point.y - centerY;
      const angle = Math.atan2(dy, dx);
      const contour = radius * (1 + .13 * Math.sin(2 * angle - seconds * .77)
        + .079 * Math.cos(3 * angle + seconds * .92) + .035 * Math.sin(5 * angle - seconds * .64));
      const distance = Math.hypot(dx, dy);
      const ripple = span * .09 * Math.sin(point.phase + seconds * .63);
      const influence = Math.exp(-(((distance - contour + ripple) / band) ** 2));
      const rate = (influence > point.response ? 9 : 4) * (.66 + point.strength * .68);
      const ease = 1 - Math.exp(-dt * rate);
      point.response += (influence - point.response) * ease;
      const edge = point.response;
      const flow = Math.sin(point.x * .008 + seconds * .53) + Math.cos(point.y * .012 - seconds * .38);
      const base = (dark ? .31 : .28) + point.strength * .30 + .04 * Math.sin(point.phase + seconds * .52);
      const alpha = base + edge * (.52 + point.strength * .46);

      const direction = angle + .27 * flow + .12 * Math.sin(point.phase + seconds);
      const nx = Math.cos(direction);
      const ny = Math.sin(direction);
      const beat = .5 + .5 * Math.sin(point.phase + seconds * (.85 + .65 * point.strength) + flow);
      const depth = .5 + .5 * Math.cos(point.phase * 1.7 + seconds * .79 - angle);
      const shift = edge * span * (.09 + .09 * depth);
      const curl = span * .044 * edge * Math.sin(point.phase + seconds * .79);
      point.offsetX += (nx * shift - ny * curl - point.offsetX) * ease;
      point.offsetY += (ny * shift + nx * curl - point.offsetY) * ease;
      const x = point.x + point.offsetX + (3 + 4 * depth) * flow;
      const y = point.y + point.offsetY + (3 + 4 * depth) * Math.cos(point.x * .011 + seconds * .62);
      // A rounded stroke with nearly coincident endpoints reads as a pinpoint.
      // Only a fraction of points stretch at any instant, even on the moving rim.
      const length = .055 + beat ** 2.8 * (.26 + edge * 2.2) * (.48 + .52 * point.strength);
      const hue = .5 + .5 * Math.sin(angle * 1.8 + flow * .68 + seconds * .38 + .58 * Math.sin(point.phase + seconds * .64));
      context.strokeStyle = palette[Math.round(hue * (palette.length - 1))];
      context.globalAlpha = Math.min(.98, alpha * (.77 + .23 * depth));
      context.lineWidth = .97 + point.strength * .49 + depth * (.34 + .45 * edge);
      context.beginPath();
      context.moveTo(x - nx * length, y - ny * length);
      context.lineTo(x + nx * length, y + ny * length);
      context.stroke();
    }
  }

  function tick(time) {
    frame = 0;
    for (const field of fields.values()) {
      if (field.visible && !document.hidden && !reducedMotion.matches) draw(field, time);
    }
    schedule();
  }

  function schedule() {
    const active = !document.hidden && !reducedMotion.matches && [...fields.values()].some(field => field.visible);
    if (active && !frame) frame = requestAnimationFrame(tick);
    if (!active && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }

  const visibility = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const field = fields.get(entry.target);
      field.visible = entry.isIntersecting;
      if (!field.visible) field.pointer.active = false;
    }
    schedule();
  });

  const sizing = new ResizeObserver(entries => {
    for (const { target: canvas, contentRect } of entries) {
      const field = fields.get(canvas);
      field.width = Math.round(contentRect.width);
      field.height = Math.round(contentRect.height);
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(field.width * scale);
      canvas.height = Math.round(field.height * scale);
      field.context.setTransform(scale, 0, 0, scale, 0, 0);
      field.points = seedField(field.width, field.height);
      field.aimX = field.x = field.width * field.centerX;
      field.aimY = field.y = field.height * field.centerY;
      draw(field, 0);
    }
  });

  function mount(surface, kind, centerX, centerY, dark = false, suppliedCanvas) {
    const canvas = suppliedCanvas || document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) return;

    canvas.classList.add('particle-layer', `particle-layer--${kind}`);
    canvas.setAttribute('aria-hidden', 'true');
    if (!suppliedCanvas) surface.prepend(canvas);

    const pointer = { x: 0, y: 0, active: false, expires: 0 };
    fields.set(canvas, { canvas, context, centerX, centerY, x: 0, y: 0, lastTime: 0, dark, pointer, points: [], width: 0, height: 0, visible: false });
    visibility.observe(canvas);
    sizing.observe(canvas);

    function pointAt(event, expires = 0) {
      if (reducedMotion.matches) return;
      Object.assign(pointer, { x: event.clientX, y: event.clientY, active: true, expires });
    }
    surface.addEventListener('pointermove', event => {
      if (event.pointerType !== 'touch') pointAt(event);
    }, { passive: true });
    surface.addEventListener('pointerdown', event => {
      if (event.pointerType === 'touch') pointAt(event, performance.now() + 770);
    }, { passive: true });
    surface.addEventListener('pointerleave', event => {
      if (event.pointerType !== 'touch') pointer.active = false;
    });
  }

  mount(document.querySelector('.hero'), 'hero', .78, .45, false, document.querySelector('.hero-particles'));
  mount(document.querySelector('.result-snapshot'), 'results', .25, .66, true);
  mount(document.querySelector('#work'), 'projects', .76, .31);
  document.querySelectorAll('#creator .social-card').forEach((card, index) => {
    mount(card, 'account', index === 0 ? .77 : .65, .34, true);
  });
  mount(document.querySelector('.proof-steps'), 'proof-card', .52, .49, true);
  mount(document.querySelector('.proof-band'), 'proof', .77, .32);

  mount(document.querySelector('#contact'), 'contact', .75, .52);

  document.addEventListener('visibilitychange', schedule);
  reducedMotion.addEventListener('change', () => {
    for (const field of fields.values()) {
      field.pointer.active = false;
      if (reducedMotion.matches && field.visible) draw(field, 0);
    }
    schedule();
  });
})();
