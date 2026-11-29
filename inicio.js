'use strict';

/* ═══════════════════════════════════════════════════════════════
   UTILITIES
═══════════════════════════════════════════════════════════════ */

const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

const debounce = (fn, ms = 100) => {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
};

const lerp = (a, b, n) => (1 - n) * a + n * b;
const isTouch = () => window.matchMedia('(hover: none)').matches;

// Verificado uma vez — evita múltiplas chamadas ao matchMedia
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ═══════════════════════════════════════════════════════════════
   SCROLL PROGRESS
═══════════════════════════════════════════════════════════════ */
const ScrollProgress = (() => {
  const bar = $('#scrollProgress');

  function update() {
    if (!bar) return;
    const doc    = document.documentElement;
    const scroll = doc.scrollTop  || document.body.scrollTop;
    const height = doc.scrollHeight - doc.clientHeight;
    bar.style.width = height > 0 ? `${(scroll / height) * 100}%` : '0%';
  }

  function init() {
    window.addEventListener('scroll', update, { passive: true });
    update();
  }

  return { init };
})();

/* ═══════════════════════════════════════════════════════════════
   CUSTOM CURSOR
   Correções: pausa RAF com visibilitychange + guard de movimento
═══════════════════════════════════════════════════════════════ */
const Cursor = (() => {
  const cursor = $('#cursor');
  let mx = -100, my = -100;
  let rx = -100, ry = -100;
  let rafId;
  let dirty = false; // só repinta quando o cursor se moveu

  function onMove(e) {
    mx = e.clientX;
    my = e.clientY;
    dirty = true;
  }

  function tick() {
    // Só recalcula LERP quando há movimento ou ainda está convergindo
    if (dirty || Math.abs(rx - mx) > 0.3 || Math.abs(ry - my) > 0.3) {
      rx = lerp(rx, mx, 0.12);
      ry = lerp(ry, my, 0.12);
      if (cursor) cursor.style.transform = `translate(${rx}px,${ry}px)`;
      dirty = false;
    }
    rafId = requestAnimationFrame(tick);
  }

  function pause()  { cancelAnimationFrame(rafId); }
  function resume() { rafId = requestAnimationFrame(tick); }

  function setHover(on) { cursor?.classList.toggle('is-hovering', on); }
  function setClick(on) { cursor?.classList.toggle('is-clicking', on); }

  function init() {
    if (!cursor || isTouch() || prefersReducedMotion) return;

    document.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mousedown', () => setClick(true));
    document.addEventListener('mouseup',   () => setClick(false));

    // Event delegation em vez de listener por elemento
    document.addEventListener('mouseover', e => {
      if (e.target.closest('a,button,[role="button"],.bento__card')) setHover(true);
    });
    document.addEventListener('mouseout', e => {
      if (e.target.closest('a,button,[role="button"],.bento__card')) setHover(false);
    });

    // Pausa o loop quando a aba fica em background
    document.addEventListener('visibilitychange', () => {
      document.hidden ? pause() : resume();
    });

    resume();
  }

  return { init };
})();

/* ═══════════════════════════════════════════════════════════════
   NAVBAR — Scroll state + active link
═══════════════════════════════════════════════════════════════ */
const Navbar = (() => {
  const navbar = $('#navbar');
  const links  = $$('[data-nav]');

  function onScroll() {
    if (!navbar) return;
    navbar.classList.toggle('is-scrolled', window.scrollY > 100);

    const offset   = 140;
    const scrollY  = window.scrollY + offset;
    let   current  = null;

    for (const link of links) {
      const el = document.getElementById(link.dataset.nav);
      if (el && el.offsetTop <= scrollY) current = link;
    }

    links.forEach(l => l.classList.remove('is-active'));
    current?.classList.add('is-active');
  }

  function init() {
    onScroll();
    window.addEventListener('scroll', debounce(onScroll, 40), { passive: true });
  }

  return { init };
})();

/* ═══════════════════════════════════════════════════════════════
   DROPDOWN
═══════════════════════════════════════════════════════════════ */
const Dropdown = (() => {
  const item = $('#techDropdownItem');
  const btn  = $('#techDropdownBtn');
  let closeTimer;

  const open  = () => { clearTimeout(closeTimer); item?.classList.add('is-open');    btn?.setAttribute('aria-expanded','true'); };
  const close = () => { closeTimer = setTimeout(() => { item?.classList.remove('is-open'); btn?.setAttribute('aria-expanded','false'); }, 140); };

  function init() {
    if (!item || !btn) return;

    btn.addEventListener('click',       e => { e.stopPropagation(); item.classList.contains('is-open') ? close() : open(); });
    item.addEventListener('mouseenter', open);
    item.addEventListener('mouseleave', close);

    $$('.navbar__dropdown-item').forEach(a => a.addEventListener('click', close));
    document.addEventListener('click',   e => { if (!item.contains(e.target)) close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    window.addEventListener('scroll', debounce(close, 60), { passive: true });
  }

  return { init };
})();

/* ═══════════════════════════════════════════════════════════════
   MOBILE MENU
═══════════════════════════════════════════════════════════════ */
const MobileMenu = (() => {
  const btn  = $('#mobileMenuBtn');
  const menu = $('#mobileMenu');
  let open   = false;

  const show = () => {
    open = true;
    menu?.classList.add('is-open');
    btn?.classList.add('is-open');
    btn?.setAttribute('aria-expanded', 'true');
    menu?.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  };

  const hide = () => {
    open = false;
    menu?.classList.remove('is-open');
    btn?.classList.remove('is-open');
    btn?.setAttribute('aria-expanded', 'false');
    menu?.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  };

  function init() {
    if (!btn || !menu) return;
    btn.addEventListener('click', () => open ? hide() : show());
    $$('.navbar__mobile-link', menu).forEach(l => l.addEventListener('click', hide));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && open) hide(); });
  }

  return { init };
})();

/* ═══════════════════════════════════════════════════════════════
   ACCORDION — smooth height animation
═══════════════════════════════════════════════════════════════ */
const Accordion = (() => {
  const DURATION = 340;
  const EASING   = 'cubic-bezier(0.16, 1, 0.3, 1)';

  function expand(accordion, panel, trigger) {
    panel.removeAttribute('hidden');
    panel.setAttribute('data-animating', '');
    panel.style.overflow = 'hidden';
    panel.style.height   = '0px';

    const target = panel.scrollHeight;

    const anim = panel.animate(
      [{ height: '0px' }, { height: `${target}px` }],
      { duration: DURATION, easing: EASING, fill: 'forwards' }
    );

    anim.onfinish = () => {
      panel.style.height   = '';
      panel.style.overflow = '';
      panel.removeAttribute('data-animating');
      anim.cancel();
    };

    accordion.classList.add('is-open');
    trigger.setAttribute('aria-expanded', 'true');
  }

  function collapse(accordion, panel, trigger) {
    panel.setAttribute('data-animating', '');
    panel.style.overflow = 'hidden';
    const current = panel.scrollHeight;

    const anim = panel.animate(
      [{ height: `${current}px` }, { height: '0px' }],
      { duration: DURATION - 40, easing: EASING, fill: 'forwards' }
    );

    anim.onfinish = () => {
      panel.setAttribute('hidden', '');
      panel.style.height   = '';
      panel.style.overflow = '';
      panel.removeAttribute('data-animating');
      anim.cancel();
    };

    accordion.classList.remove('is-open');
    trigger.setAttribute('aria-expanded', 'false');
  }

  function closeGroupSiblings(accordion) {
    const group = accordion.closest('[id$="-accordions"]') || accordion.parentElement;
    $$('[data-accordion]', group).forEach(sibling => {
      if (sibling === accordion) return;
      const t = $('[aria-expanded]', sibling);
      if (t?.getAttribute('aria-expanded') !== 'true') return;
      const p = document.getElementById(t.getAttribute('aria-controls'));
      if (p) collapse(sibling, p, t);
    });
  }

  function init() {
    $$('[data-accordion]').forEach(accordion => {
      const trigger = $('[aria-expanded]', accordion);
      if (!trigger) return;
      const panel = document.getElementById(trigger.getAttribute('aria-controls'));
      if (!panel) return;

      panel.setAttribute('hidden', '');
      trigger.setAttribute('aria-expanded', 'false');

      trigger.addEventListener('click', () => {
        const isOpen = trigger.getAttribute('aria-expanded') === 'true';
        if (isOpen) {
          collapse(accordion, panel, trigger);
        } else {
          closeGroupSiblings(accordion);
          expand(accordion, panel, trigger);
        }
      });

      trigger.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); trigger.click(); }
      });
    });
  }

  return { init };
})();

/* ═══════════════════════════════════════════════════════════════
   SCROLL REVEAL — IntersectionObserver
   Correção: respeita prefers-reduced-motion
═══════════════════════════════════════════════════════════════ */
const Reveal = (() => {
  function init() {
    const els = $$('.reveal');
    if (!els.length) return;

    // Com motion reduzido, mostra tudo imediatamente sem animação
    if (prefersReducedMotion) {
      els.forEach(el => el.classList.add('is-visible'));
      return;
    }

    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add('is-visible');
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });

    els.forEach(el => io.observe(el));
  }

  return { init };
})();

/* ═══════════════════════════════════════════════════════════════
   SKILL BARS — trigger when visible
═══════════════════════════════════════════════════════════════ */
const SkillBars = (() => {
  function init() {
    const fills = $$('.skill-item__fill');
    if (!fills.length) return;

    if (prefersReducedMotion) {
      fills.forEach(f => { f.style.animationPlayState = 'running'; });
      return;
    }

    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.style.animationPlayState = 'running';
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.3 });

    fills.forEach(f => { f.style.animationPlayState = 'paused'; io.observe(f); });
  }

  return { init };
})();

/* ═══════════════════════════════════════════════════════════════
   STAT COUNTER — animate numbers on first view
   Correção: respeita prefers-reduced-motion
═══════════════════════════════════════════════════════════════ */
const StatCounter = (() => {
  function countUp(el, target, duration = 800) {
    if (prefersReducedMotion) { el.textContent = target; return; }

    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const ease     = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(ease * target);
      if (progress < 1) requestAnimationFrame(tick);
      else el.textContent = target;
    };
    requestAnimationFrame(tick);
  }

  function init() {
    const els = $$('[data-count]');
    if (!els.length) return;

    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          countUp(e.target, parseInt(e.target.dataset.count, 10));
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.5 });

    els.forEach(el => io.observe(el));
  }

  return { init };
})();

/* ═══════════════════════════════════════════════════════════════
   BENTO SPOTLIGHT — mouse-tracked radial gradient
   Correções: cache getBoundingClientRect em mouseenter + RAF throttle
═══════════════════════════════════════════════════════════════ */
const BentoSpotlight = (() => {
  function init() {
    if (isTouch()) return;

    $$('.bento__card').forEach(card => {
      let rect;
      let rafPending = false;

      // Calcula rect uma vez ao entrar — evita reflow em cada mousemove
      card.addEventListener('mouseenter', () => {
        rect = card.getBoundingClientRect();
      });

      card.addEventListener('mousemove', e => {
        if (!rect || rafPending) return;
        rafPending = true;
        requestAnimationFrame(() => {
          card.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
          card.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
          rafPending = false;
        });
      });

      card.addEventListener('mouseleave', () => {
        rect = null;
        card.style.setProperty('--mouse-x', '-9999px');
        card.style.setProperty('--mouse-y', '-9999px');
      });

      // Recalcula rect se a janela for redimensionada
      window.addEventListener('resize', debounce(() => {
        if (rect) rect = card.getBoundingClientRect();
      }, 200), { passive: true });
    });
  }

  return { init };
})();

/* ═══════════════════════════════════════════════════════════════
   MAGNETIC BUTTONS — subtle pull effect
   Correção: cache getBoundingClientRect em mouseenter
═══════════════════════════════════════════════════════════════ */
const MagneticBtn = (() => {
  const STRENGTH = 0.3;

  function init() {
    if (isTouch()) return;

    $$('.js-magnetic').forEach(btn => {
      let rect;

      btn.addEventListener('mouseenter', () => {
        rect = btn.getBoundingClientRect();
      });

      btn.addEventListener('mousemove', e => {
        if (!rect) return;
        const dx = e.clientX - (rect.left + rect.width  / 2);
        const dy = e.clientY - (rect.top  + rect.height / 2);
        btn.style.transform = `translate(${dx * STRENGTH}px, ${dy * STRENGTH}px)`;
      });

      btn.addEventListener('mouseleave', () => {
        rect = null;
        btn.style.transform  = '';
        btn.style.transition = `transform 500ms cubic-bezier(0.34,1.56,0.64,1)`;
        setTimeout(() => { btn.style.transition = ''; }, 500);
      });
    });
  }

  return { init };
})();

/* ═══════════════════════════════════════════════════════════════
   CARD TILT — 3D tilt effect on bento cards
   Correção: cache getBoundingClientRect em mouseenter
═══════════════════════════════════════════════════════════════ */
const CardTilt = (() => {
  const MAX_ROT  = 9;
  const SCALE    = 1.025;
  const EASE_IN  = 'cubic-bezier(0.16, 1, 0.3, 1)';
  const EASE_OUT = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

  function apply(card, e) {
    const rect = card._tiltRect;
    if (!rect) return;

    const nx = (e.clientX - rect.left)  / rect.width  * 2 - 1;
    const ny = (e.clientY - rect.top)   / rect.height * 2 - 1;

    card.style.transform =
      `perspective(1000px) rotateX(${-ny * MAX_ROT}deg) rotateY(${nx * MAX_ROT}deg) scale(${SCALE})`;

    const pctX = ((e.clientX - rect.left) / rect.width)  * 100;
    const pctY = ((e.clientY - rect.top)  / rect.height) * 100;
    card.style.setProperty('--tilt-x', `${pctX}%`);
    card.style.setProperty('--tilt-y', `${pctY}%`);
  }

  function enter(card) {
    card.classList.add('is-tilting');
    // Cache do rect aqui — uma vez por hover, não a cada mousemove
    card._tiltRect = card.getBoundingClientRect();
    card.style.transition = `transform 80ms ${EASE_IN}, border-color var(--t-base), box-shadow var(--t-base)`;
  }

  function leave(card) {
    card.classList.remove('is-tilting');
    card._tiltRect = null;
    card.style.transition = `transform 600ms ${EASE_OUT}, border-color var(--t-base), box-shadow var(--t-base)`;
    card.style.transform  = '';
    card.style.setProperty('--tilt-x', '50%');
    card.style.setProperty('--tilt-y', '50%');
  }

  function init() {
    if (isTouch() || prefersReducedMotion) return;

    $$('.bento__card').forEach(card => {
      card.addEventListener('mouseenter', ()  => enter(card));
      card.addEventListener('mousemove',  e   => apply(card, e));
      card.addEventListener('mouseleave', ()  => leave(card));
    });
  }

  return { init };
})();

/* ═══════════════════════════════════════════════════════════════
   SMOOTH ANCHOR SCROLL
═══════════════════════════════════════════════════════════════ */
const SmoothScroll = (() => {
  function init() {
    document.querySelectorAll('a[href^="#"]').forEach(a => {
      a.addEventListener('click', e => {
        const id = a.getAttribute('href');
        if (id === '#') return;
        const target = document.querySelector(id);
        if (!target) return;
        e.preventDefault();
        const navH = parseInt(
          getComputedStyle(document.documentElement).getPropertyValue('--navbar-h'), 10
        ) || 62;
        const top = target.getBoundingClientRect().top + window.scrollY - navH;
        window.scrollTo({ top, behavior: prefersReducedMotion ? 'instant' : 'smooth' });
      });
    });
  }

  return { init };
})();

/* ═══════════════════════════════════════════════════════════════
   WIP MODAL
═══════════════════════════════════════════════════════════════ */
const WipModal = (() => {
  const modal    = $('#wipModal');
  const backdrop = $('#wipModalBackdrop');
  const closeBtn = $('#wipModalClose');
  const trigger  = $('#bento-portfolio');

  function open() {
    if (!modal) return;
    modal.setAttribute('aria-hidden', 'false');
    modal.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    closeBtn?.focus();
  }

  function close() {
    if (!modal) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    trigger?.focus();
  }

  function init() {
    if (!modal || !trigger) return;

    trigger.addEventListener('click', e => { e.preventDefault(); open(); });
    closeBtn?.addEventListener('click', close);
    backdrop?.addEventListener('click', close);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && modal.classList.contains('is-open')) close();
    });
  }

  return { init };
})();

/* ═══════════════════════════════════════════════════════════════
   SPLINE HERO — 3D background with mobile fallback
═══════════════════════════════════════════════════════════════ */
const SplineHero = (() => {
  function init() {
    const wrap = $('#heroSpline');
    if (!wrap) return;

    if (window.matchMedia('(max-width: 768px)').matches) {
      wrap.remove();
      return;
    }

    const viewer = wrap.querySelector('spline-viewer');
    if (!viewer) return;

    viewer.addEventListener('load', () => wrap.classList.add('is-loaded'));
  }

  return { init };
})();

/* ═══════════════════════════════════════════════════════════════
   SCROLL ANIMATIONS — GSAP ScrollTrigger
═══════════════════════════════════════════════════════════════ */
const ScrollAnimations = (() => {
  function init() {
    if (typeof gsap === 'undefined') return;
    if (prefersReducedMotion) return;

    gsap.registerPlugin(ScrollTrigger);

    gsap.from('#navbar', {
      y: -50, opacity: 0, duration: 0.8, ease: 'power2.out', clearProps: 'all',
    });

    gsap.from('.skill-tag', {
      scrollTrigger: { trigger: '.skill-tags', start: 'top 88%', once: true },
      y: 20, opacity: 0, duration: 0.4, stagger: 0.07, ease: 'power2.out', delay: 0.3,
    });

    gsap.from('.experience-card', {
      scrollTrigger: { trigger: '.resume__block--experience', start: 'top 85%', once: true },
      x: -40, opacity: 0, duration: 0.7, ease: 'power2.out', delay: 0.3,
    });

    gsap.from('.bento__card', {
      scrollTrigger: { trigger: '.bento__grid', start: 'top 85%', once: true },
      scale: 0.95, opacity: 0, duration: 0.6, stagger: 0.12, ease: 'power2.out', delay: 0.2,
    });

    gsap.from('.footer', {
      scrollTrigger: { trigger: '.footer', start: 'top 92%', once: true },
      opacity: 0, duration: 0.8, ease: 'power1.out',
    });
  }

  return { init };
})();

/* ═══════════════════════════════════════════════════════════════
   BOOT
═══════════════════════════════════════════════════════════════ */
function init() {
  ScrollProgress.init();
  Cursor.init();
  Navbar.init();
  Dropdown.init();
  MobileMenu.init();
  Accordion.init();
  Reveal.init();
  SkillBars.init();
  StatCounter.init();
  BentoSpotlight.init();
  CardTilt.init();
  MagneticBtn.init();
  SmoothScroll.init();
  SplineHero.init();
  ScrollAnimations.init();
}

document.readyState === 'loading'
  ? document.addEventListener('DOMContentLoaded', init)
  : init();

/* ═══════════════════════════════════════════════════════════════
   HERO PARTICLES — canvas interativo com repulsão de cursor
   Correção: pausa o loop quando a aba fica em background
═══════════════════════════════════════════════════════════════ */
(function () {
  const canvas = document.getElementById('heroParticles');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  function resize() {
    const wrap = canvas.parentElement;
    canvas.width  = wrap.offsetWidth;
    canvas.height = wrap.offsetHeight;
  }
  resize();
  window.addEventListener('resize', debounce(resize, 150), { passive: true });

  const mouse = { x: -9999, y: -9999 };
  const REPEL_RADIUS = 100;
  const REPEL_FORCE  = 5;

  // Cache do rect do canvas — recalculado apenas no resize
  let canvasRect = canvas.getBoundingClientRect();
  window.addEventListener('resize', debounce(() => {
    canvasRect = canvas.getBoundingClientRect();
  }, 200), { passive: true });

  canvas.parentElement.addEventListener('mousemove', e => {
    mouse.x = e.clientX - canvasRect.left;
    mouse.y = e.clientY - canvasRect.top;
  }, { passive: true });
  canvas.parentElement.addEventListener('mouseleave', () => {
    mouse.x = -9999;
    mouse.y = -9999;
  });

  const VIOLET = [139, 92, 246];
  const TEAL   = [34, 211, 238];
  const COUNT  = 90;

  function rand(min, max) { return Math.random() * (max - min) + min; }

  function makeParticle() {
    const color = Math.random() > 0.5 ? VIOLET : TEAL;
    return {
      x: rand(0, canvas.width),  y: rand(0, canvas.height),
      ox: 0, oy: 0,
      vx: rand(-0.3, 0.3),       vy: rand(-0.4, 0.1),
      r:  rand(1, 3.2),
      alpha: rand(0.3, 0.9),     da: rand(-0.006, 0.006),
      color,
    };
  }

  const particles = Array.from({ length: COUNT }, makeParticle);

  const CONNECT_DIST = 90;

  function drawLine(a, b, dist) {
    const t = 1 - dist / CONNECT_DIST;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = `rgba(139,92,246,${t * 0.18})`;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  const ORBS = Array.from({ length: 4 }, (_, i) => ({
    cx: rand(0.2, 0.8), cy: rand(0.2, 0.8),
    r:  rand(40, 80),
    speed: rand(0.0008, 0.0016),
    phase: rand(0, Math.PI * 2),
    color: i % 2 === 0 ? VIOLET : TEAL,
  }));

  let t = 0;
  let rafId;

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    t += 1;

    ORBS.forEach(o => {
      const cx = (o.cx + 0.12 * Math.sin(t * o.speed + o.phase)) * canvas.width;
      const cy = (o.cy + 0.12 * Math.cos(t * o.speed * 0.7 + o.phase)) * canvas.height;
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, o.r);
      grad.addColorStop(0, `rgba(${o.color.join(',')},0.13)`);
      grad.addColorStop(1, `rgba(${o.color.join(',')},0)`);
      ctx.beginPath();
      ctx.arc(cx, cy, o.r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
    });

    particles.forEach((p, i) => {
      const dx = p.x - mouse.x;
      const dy = p.y - mouse.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < REPEL_RADIUS && dist > 0) {
        const force = (REPEL_RADIUS - dist) / REPEL_RADIUS;
        p.ox += (dx / dist) * force * REPEL_FORCE;
        p.oy += (dy / dist) * force * REPEL_FORCE;
      }

      p.ox *= 0.88; p.oy *= 0.88;
      p.x += p.vx + p.ox;
      p.y += p.vy + p.oy;

      p.alpha += p.da;
      if (p.alpha <= 0.1 || p.alpha >= 1) p.da *= -1;
      if (p.x < 0) p.x = canvas.width;
      if (p.x > canvas.width)  p.x = 0;
      if (p.y < 0) p.y = canvas.height;
      if (p.y > canvas.height) p.y = 0;

      for (let j = i + 1; j < particles.length; j++) {
        const ddx = particles[j].x - p.x;
        const ddy = particles[j].y - p.y;
        const d = Math.sqrt(ddx * ddx + ddy * ddy);
        if (d < CONNECT_DIST) drawLine(p, particles[j], d);
      }

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${p.color.join(',')},${p.alpha})`;
      ctx.fill();
    });

    rafId = requestAnimationFrame(draw);
  }

  // Pausa o canvas quando a aba está em background
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(rafId);
    } else {
      rafId = requestAnimationFrame(draw);
    }
  });

  // Não inicia o canvas se o usuário prefere movimento reduzido
  if (!prefersReducedMotion) {
    rafId = requestAnimationFrame(draw);
  }
})();
