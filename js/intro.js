(() => {
    const intro = document.getElementById('intro');
    const sharedMapUrl = 'https://flood-map-capstone.pages.dev/#map';
    const pages = [...document.querySelectorAll('.page')];
    const names = ['Walkthrough overview', 'Step 1 · Observe safely', 'Step 2 · Human review', 'Step 3 · Shared map', 'Step 4 · Open the map'];
    const durations = [9000, 10000, 9500, 9000, 0];
    const chapter = document.getElementById('chapter');
    const bars = [...document.querySelectorAll('#progress i')];
    const clickHint = document.querySelector('.click-hint');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let current = 0;
    let timer = 0;
    let changing = false;
    let autoplayFinished = false;
    let pointerStart = null;
    let suppressClickUntil = 0;
    let queuedIndex = null;

    function stopTimer() { clearTimeout(timer); timer = 0; }
    function schedule() {
      stopTimer();
      if (autoplayFinished || document.hidden || reduceMotion.matches || current >= pages.length - 1) return;
      timer = setTimeout(() => show(current + 1), durations[current]);
    }
    function updateWalkthroughUI() {
      chapter.textContent = `${String(current + 1).padStart(2, '0')} / 05 · ${names[current]}`;
      bars.forEach((bar, index) => {
        bar.classList.toggle('complete', index < current);
        bar.classList.toggle('current', index === current && current < pages.length - 1);
      });
      document.documentElement.style.setProperty('--chapter-duration', `${durations[current]}ms`);
      clickHint.hidden = false;
      document.title = `${String(current + 1).padStart(2, '0')} — ${names[current]} · Puerto Princesa Flood Map`;
    }
    function show(index) {
      const nextIndex = Math.max(0, Math.min(pages.length - 1, index));
      if (changing) {
        queuedIndex = nextIndex;
        return;
      }
      if (nextIndex === current && pages[current].classList.contains('active')) {
        updateWalkthroughUI();
        schedule();
        return;
      }
      changing = true;
      stopTimer();
      const outgoing = pages[current];
      current = nextIndex;
      if (current === pages.length - 1) autoplayFinished = true;
      pages.forEach((page, pageIndex) => {
        const isCurrent = pageIndex === current;
        if (page !== outgoing) page.classList.remove('leaving');
        page.classList.toggle('active', isCurrent);
        page.setAttribute('aria-hidden', String(!isCurrent));
      });
      outgoing.classList.add('leaving');
      const incoming = pages[current];
      incoming.style.animation = 'none';
      void incoming.offsetWidth;
      incoming.style.animation = '';
      updateWalkthroughUI();
      setTimeout(() => {
        outgoing.classList.remove('leaving');
        changing = false;
        const queued = queuedIndex;
        queuedIndex = null;
        if (queued !== null && queued !== current) {
          show(queued);
          return;
        }
        schedule();
      }, 660);
    }
    function advance() { if (current < pages.length - 1) show(current + 1); }

    intro.addEventListener('click', (event) => {
      if (Date.now() < suppressClickUntil || event.target.closest('a')) return;
      window.location.assign(sharedMapUrl);
    });
    intro.addEventListener('pointerdown', (event) => {
      if (event.target.closest('a, button')) return;
      intro.focus({ preventScroll: true });
      pointerStart = { x: event.clientX, y: event.clientY };
    });
    intro.addEventListener('pointerup', (event) => {
      if (!pointerStart || event.target.closest('a, button')) return;
      const horizontal = event.clientX - pointerStart.x;
      const vertical = event.clientY - pointerStart.y;
      pointerStart = null;
      if (Math.abs(horizontal) < 55 || Math.abs(horizontal) < Math.abs(vertical)) return;
      suppressClickUntil = Date.now() + 450;
      if (horizontal < 0) advance(); else show(current - 1);
    });
    intro.addEventListener('keydown', (event) => {
      if (['PageDown', 'Enter', ' '].includes(event.key)) { event.preventDefault(); advance(); }
      else if (event.key === 'PageUp') { event.preventDefault(); show(current - 1); }
      else if (event.key === 'Home') { event.preventDefault(); show(0); }
      else if (event.key === 'End') { event.preventDefault(); show(pages.length - 1); }
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) stopTimer(); else schedule(); });
    reduceMotion.addEventListener?.('change', () => { if (reduceMotion.matches) stopTimer(); else schedule(); });
    show(0);
  })();
