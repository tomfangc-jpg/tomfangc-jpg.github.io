(() => {
  const section = document.querySelector('#about');
  const columns = [...section.querySelector('.about-grid').children];
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) return;
  canvas.className = 'resume-pattern';
  canvas.setAttribute('aria-hidden', 'true');
  section.prepend(canvas);

  // Outlines for the creative profile and the career timeline, in local coordinates.
  const motifs = [
    [[[.12,.88],[.29,.43],[.65,.16],[.87,.38],[.58,.73],[.12,.88]],
     [[.13,.87],[.48,.52]], [[.35,.39],[.64,.68]]],
    [[[.10,.81],[.10,.62],[.26,.62],[.26,.81],[.10,.81]],
     [[.39,.81],[.39,.45],[.55,.45],[.55,.81],[.39,.81]],
     [[.68,.81],[.68,.30],[.84,.30],[.84,.81],[.68,.81]],
     [[.12,.44],[.40,.29],[.52,.34],[.86,.09],[.69,.10]], [[.86,.09],[.83,.25]]],
  ];
  const colors = ['#2668c8', '#e57961', '#515661', '#6a67ae'];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let dots = [];
  let width = 0;
  let height = 0;
  let zone = -1;
  let progress = [0, 0];
  let frame = 0;
  let lastTime = 0;

  function targets(paths, cx, cy, size) {
    const samples = [];
    for (const path of paths) {
      for (let i = 1; i < path.length; i++) {
        const [x, y] = path[i - 1];
        const dx = path[i][0] - x;
        const dy = path[i][1] - y;
        const steps = Math.ceil(Math.hypot(dx, dy) * size / 4);
        for (let j = 0; j < steps; j++) {
          samples.push({ x: cx + (x + dx * j / steps - .5) * size,
            y: cy + (y + dy * j / steps - .5) * size });
        }
      }
    }
    return samples;
  }

  function paint() {
    context.clearRect(0, 0, width, height);
    dots.forEach((dot, i) => {
      const reveal = progress[dot.side] ?? 0;
      const delay = (i % 19) * .012;
      const stagger = Math.max(0, (reveal - delay) / (1 - delay));
      const amount = dot.target ? stagger * stagger * (3 - 2 * stagger) : 0;
      const x = dot.x + ((dot.target?.x ?? dot.x) - dot.x) * amount;
      const y = dot.y + ((dot.target?.y ?? dot.y) - dot.y) * amount;
      context.globalAlpha = .32 + .55 * amount;
      context.fillStyle = amount > .15 || i % 9 === 0 ? colors[i % colors.length] : '#353a42';
      context.beginPath();
      context.arc(x, y, 1 + .55 * amount, 0, 2 * Math.PI);
      context.fill();
    });
  }

  function resize() {
    const bounds = section.getBoundingClientRect();
    width = section.clientWidth;
    height = section.clientHeight;
    const scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    dots = [];
    for (let y = 11; y < height; y += 23) {
      for (let x = 11; x < width; x += 23) dots.push({ x, y });
    }
    columns.forEach((column, side) => {
      const box = column.getBoundingClientRect();
      const size = Math.min(130, box.width * .29);
      const cx = box.right - bounds.left - size * .61;
      const cy = Math.max(size * .52, box.top - bounds.top - size * .34);
      const shape = targets(motifs[side], cx, cy, size);
      const pool = dots.filter(dot => !dot.target)
        .sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy))
        .slice(0, shape.length);
      pool.forEach((dot, i) => { dot.side = side; dot.target = shape[i]; });
    });
    paint();
  }

  function tick(time) {
    frame = 0;
    const follow = reduced.matches ? 1 : 1 - Math.exp(-Math.min(50, time - lastTime) / 120);
    lastTime = time;
    let moving = false;
    progress = progress.map((value, side) => {
      const target = Number(side === zone);
      const next = value + (target - value) * follow;
      if (Math.abs(next - target) < .002) return target;
      moving = true;
      return next;
    });
    paint();
    if (moving) frame = requestAnimationFrame(tick);
  }
  function select(next) {
    if (zone === next) return;
    zone = next;
    if (!frame) {
      lastTime = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function choose(event) {
    const left = columns[0].getBoundingClientRect();
    const right = columns[1].getBoundingClientRect();
    const stacked = right.top >= left.bottom - 1;
    select(stacked ? Number(event.clientY >= (left.bottom + right.top) / 2)
      : Number(event.clientX >= (left.right + right.left) / 2));
  }
  section.addEventListener('pointermove', choose, { passive: true });
  section.addEventListener('pointerdown', choose, { passive: true });
  section.addEventListener('pointerleave', () => select(-1));
  section.addEventListener('focusin', event => select(Number(columns[1].contains(event.target))));
  section.addEventListener('focusout', event => { if (!section.contains(event.relatedTarget)) select(-1); });
  new ResizeObserver(resize).observe(section);
  resize();
})();
