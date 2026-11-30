(() => {
  const panels = document.querySelectorAll('.result-transition, .scroll-pop-anchor');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  function animatePanel(transition) {
    const isSocial = transition.classList.contains("social-grid");
    let frame = 0;
    let previousTime = 0;
    let position = 1;
    let target = 1;
    let velocity = 0;

    function render() {
      const progress = Math.max(0, Math.min(1.075, position));
      const collapse = Math.max(0, 1 - progress);
      transition.style.setProperty('--panel-rise', `${((1 - progress) * 94).toFixed(2)}px`);
      transition.style.setProperty('--panel-scale', (.72 + progress * .28).toFixed(4));
      transition.style.setProperty('--panel-radius', `${(30 + collapse * 20).toFixed(2)}px`);
    }

    function tick(time) {
      const delta = Math.min(.025, Math.max(0, (time - previousTime) / 1000));
      previousTime = time;
      // Let the card carry a little momentum after the scroll gesture ends.
      velocity += ((target - position) * 330 - velocity * 19.5) * delta;
      position += velocity * delta;
      if (Math.abs(target - position) < .001 && Math.abs(velocity) < .01) {
        position = target;
        velocity = 0;
        frame = 0;
      } else {
        frame = requestAnimationFrame(tick);
      }
      render();
    }

    function sync(immediate = false) {
      const viewportHeight = document.documentElement.clientHeight;
      const top = transition.getBoundingClientRect().top;
      const travel = isSocial ? viewportHeight * .64 : Math.min(310, viewportHeight * .42);
      const progress = Math.max(0, Math.min(1, (viewportHeight * .96 - top) / travel));
      target = reducedMotion.matches ? 1 : progress * progress * (3 - 2 * progress);

      if (immediate || reducedMotion.matches) {
        cancelAnimationFrame(frame);
        frame = 0;
        velocity = 0;
        position = target;
        render();
      } else if (!frame && target !== position) {
        previousTime = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }
    return sync;
  }

  const updates = Array.from(panels, animatePanel);
  function sync(immediate = false) {
    updates.forEach(update => update(immediate));
  }

  window.addEventListener('scroll', () => sync(), { passive: true });
  window.addEventListener('resize', () => sync(true), { passive: true });
  window.addEventListener('pageshow', () => sync(true));
  reducedMotion.addEventListener('change', () => sync(true));
  const observer = new ResizeObserver(() => sync());
  observer.observe(document.querySelector('.hero'));
  observer.observe(document.querySelector('.ticker'));
  sync(true);
})();
