import { HERO_CAMERAS, TOUR_DATES, DISPATCHES } from './data.js';
import { VinylAudioEngine } from './audio.js';
import { GalleryExhibition } from './gallery.js';

function initPreloader() {
  const preloader = document.getElementById('preloader');
  const fill = document.getElementById('preloader-fill');
  const pctEl = document.getElementById('preloader-pct');

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    preloader?.classList.add('is-done');
    document.body.classList.remove('is-loading');
    return;
  }

  let pct = 0;
  const step = () => {
    pct = Math.min(100, pct + Math.floor(Math.random() * 18 + 18));
    if (fill) fill.style.width = `${pct}%`;
    if (pctEl) pctEl.textContent = `${String(pct).padStart(2, '0')}%`;

    if (pct < 100) {
      setTimeout(step, 40);
    } else {
      setTimeout(() => {
        preloader?.classList.add('is-done');
        document.body.classList.remove('is-loading');
      }, 140);
    }
  };
  setTimeout(step, 40);
}

function initCustomCursor() {
  if (!window.matchMedia('(pointer: fine)').matches) return;
  const cursor = document.getElementById('cursor');
  const dot = cursor?.querySelector('.cursor__dot');
  const ring = cursor?.querySelector('.cursor__ring');
  const label = document.getElementById('cursor-label');
  if (!cursor || !dot || !ring) return;

  let mx = window.innerWidth / 2;
  let my = window.innerHeight / 2;
  let rx = mx;
  let ry = my;

  window.addEventListener('mousemove', (e) => {
    mx = e.clientX;
    my = e.clientY;
    dot.style.left = `${mx}px`;
    dot.style.top = `${my}px`;

    const target = e.target.closest?.('[data-cursor]');
    if (target) {
      cursor.classList.add('is-active');
      if (label) label.textContent = target.dataset.cursor;
    } else {
      cursor.classList.remove('is-active');
    }
  });

  const tick = () => {
    rx += (mx - rx) * 0.17;
    ry += (my - ry) * 0.17;
    ring.style.left = `${rx}px`;
    ring.style.top = `${ry}px`;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function initHeroParallaxAndCams() {
  const hero = document.getElementById('hero');
  const imgOuter = document.getElementById('hero-img-outer');
  const imgInner = document.getElementById('hero-img-inner');
  const camBtn = document.getElementById('hero-stage-toggle');
  const dateEl = hero?.querySelector('.hero__date');
  const cityEl = hero?.querySelector('.hero__city');

  let camIdx = 0;

  hero?.addEventListener('mousemove', (e) => {
    const rect = hero.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    if (imgInner) {
      imgInner.style.transform = `scale(1.04) translate3d(${-nx * 16}px, ${-ny * 12}px, 0)`;
    }
    if (imgOuter) {
      imgOuter.style.transform = `scale(1.1) translate3d(${nx * 10}px, ${ny * 8}px, 0)`;
    }
  });

  hero?.addEventListener('mouseleave', () => {
    if (imgInner) imgInner.style.transform = 'scale(1.03)';
    if (imgOuter) imgOuter.style.transform = 'scale(1.08)';
  });

  camBtn?.addEventListener('click', () => {
    camIdx = (camIdx + 1) % HERO_CAMERAS.length;
    const cam = HERO_CAMERAS[camIdx];
    if (imgInner) {
      imgInner.style.opacity = '0.25';
      setTimeout(() => {
        imgInner.src = cam.image;
        imgInner.alt = cam.alt;
        imgInner.style.opacity = '1';
      }, 220);
    }
    if (imgOuter) {
      imgOuter.src = cam.image;
    }
    camBtn.querySelector('span').textContent = cam.label;
    if (dateEl) dateEl.textContent = cam.date;
    if (cityEl) cityEl.textContent = cam.city;
  });
}

function initMenuOverlay() {
  const openBtn = document.getElementById('menu-open-btn');
  const closeBtn = document.getElementById('menu-close-btn');
  const overlay = document.getElementById('menu-overlay');
  const previewImg = document.getElementById('menu-preview-img');
  const links = overlay?.querySelectorAll('.menu-link') || [];

  const setOpen = (open) => {
    overlay?.classList.toggle('is-open', open);
    overlay?.setAttribute('aria-hidden', String(!open));
    openBtn?.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('is-modal-open', open);
  };

  openBtn?.addEventListener('click', () => setOpen(true));
  closeBtn?.addEventListener('click', () => setOpen(false));
  overlay?.querySelector('.menu-overlay__backdrop')?.addEventListener('click', () => setOpen(false));

  links.forEach((link) => {
    link.addEventListener('mouseenter', () => {
      if (previewImg && link.dataset.preview) {
        previewImg.src = link.dataset.preview;
      }
    });
    link.addEventListener('click', () => setOpen(false));
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && overlay?.classList.contains('is-open')) {
      setOpen(false);
    }
  });
}

function initScrollRevealAndMarquee() {
  const reveals = document.querySelectorAll('.reveal');
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          if (entry.target.classList.contains('manifesto__stats')) {
            animateCounters(entry.target);
          }
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
  );
  reveals.forEach((el) => observer.observe(el));

  function animateCounters(wrap) {
    wrap.querySelectorAll('[data-count]').forEach((el) => {
      const target = Number(el.dataset.count);
      const raw = el.textContent.trim();
      const hasSgr = raw.startsWith('SGR');
      const hasK = raw.includes('K');
      const hasPlus = raw.endsWith('+');
      const start = performance.now();
      const dur = 950;
      const tick = (now) => {
        const p = Math.min(1, (now - start) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        const val = Math.round(target * eased);
        if (hasK) {
          el.textContent = `${Math.round(val / 1000)}K${hasPlus ? '+' : ''}`;
        } else if (hasSgr) {
          el.textContent = `SGR${val}${hasPlus ? '+' : ''}`;
        } else {
          el.textContent = `${val}${hasPlus ? '+' : ''}`;
        }
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  // Scroll-velocity reactive kinetic marquee
  const track = document.getElementById('marquee-track');
  if (!track) return;
  let offset = 0;
  let lastY = window.scrollY;
  let boost = 0;

  window.addEventListener(
    'scroll',
    () => {
      const dy = Math.abs(window.scrollY - lastY);
      lastY = window.scrollY;
      boost = Math.min(8, boost + dy * 0.08);
    },
    { passive: true }
  );

  const animateMarquee = () => {
    boost *= 0.92;
    offset -= 0.75 + boost;
    const halfWidth = track.scrollWidth / 2;
    if (halfWidth > 0 && Math.abs(offset) >= halfWidth) {
      offset += halfWidth;
    }
    track.style.transform = `translate3d(${offset}px, 0, 0)`;
    requestAnimationFrame(animateMarquee);
  };
  requestAnimationFrame(animateMarquee);
}

function initPortraitFlip() {
  const frame = document.getElementById('portrait-frame');
  frame?.addEventListener('click', () => {
    frame.classList.toggle('is-flipped');
  });
}

function initTourAndModals() {
  const table = document.getElementById('tour-table');
  const filterWrap = document.getElementById('tour-filters');
  const ticketModal = document.getElementById('ticket-modal');
  const ticketBody = document.getElementById('ticket-modal-body');
  const dispatchGrid = document.getElementById('dispatch-grid');
  const dispatchModal = document.getElementById('dispatch-modal');
  const dispatchKicker = document.getElementById('dispatch-modal-kicker');
  const dispatchBody = document.getElementById('dispatch-modal-body');

  let activeRegion = 'all';

  const renderTour = () => {
    if (!table) return;
    const rows =
      activeRegion === 'all' ? TOUR_DATES : TOUR_DATES.filter((d) => d.region === activeRegion);

    table.innerHTML = rows
      .map(
        (d) => `
      <div class="tour-row">
        <div class="tour-row__date">${d.date} · ${d.year}</div>
        <div class="tour-row__city">${d.city}</div>
        <div class="tour-row__venue">${d.venue}</div>
        <div>
          <span class="tour-badge ${d.hot ? 'tour-badge--hot' : ''}">${d.status}</span>
        </div>
        <div>
          <button
            class="${d.soldOut ? 'btn-outline btn-outline--sm' : 'btn-signal btn-signal--sm'}"
            type="button"
            data-open-ticket="${d.id}"
            data-cursor="PASS"
          >
            ${d.soldOut ? 'WAITLIST' : 'TICKETS'}
          </button>
        </div>
      </div>`
      )
      .join('');
  };

  renderTour();

  filterWrap?.addEventListener('click', (e) => {
    const pill = e.target.closest('.filter-pill');
    if (!pill) return;
    activeRegion = pill.dataset.region;
    filterWrap.querySelectorAll('.filter-pill').forEach((p) => p.classList.remove('is-active'));
    pill.classList.add('is-active');
    renderTour();
  });

  // Render Dispatches
  if (dispatchGrid) {
    dispatchGrid.innerHTML = DISPATCHES.map(
      (item) => `
      <article class="dispatch-card reveal is-visible" data-open-dispatch="${item.id}" data-cursor="READ">
        <div class="dispatch-card__img">
          <img src="${item.image}" alt="${item.title}" loading="lazy" />
        </div>
        <div class="dispatch-card__body">
          <span class="label-mono">${item.kicker} · ${item.date}</span>
          <h3 class="dispatch-card__title">${item.title}</h3>
          <p class="dispatch-card__excerpt">${item.excerpt}</p>
          <span class="dispatch-card__cta">READ DISPATCH →</span>
        </div>
      </article>`
    ).join('');
  }

  const openModal = (modalEl) => {
    modalEl?.classList.add('is-open');
    modalEl?.setAttribute('aria-hidden', 'false');
    document.body.classList.add('is-modal-open');
  };

  const closeAllModals = () => {
    document.querySelectorAll('.modal.is-open').forEach((m) => {
      m.classList.remove('is-open');
      m.setAttribute('aria-hidden', 'true');
    });
    document.body.classList.remove('is-modal-open');
  };

  document.addEventListener('click', (e) => {
    if (e.target.matches('[data-close-modal]') || e.target.closest('[data-close-modal]')) {
      closeAllModals();
      return;
    }

    const ticketTrigger = e.target.closest('[data-open-ticket]');
    if (ticketTrigger) {
      const show = TOUR_DATES.find((s) => s.id === ticketTrigger.dataset.openTicket) || TOUR_DATES[0];
      if (ticketBody) {
        ticketBody.innerHTML = `
          <span class="label-mono">${show.date} ${show.year} // ${show.city}</span>
          <h3>${show.venue}</h3>
          <p>${show.note}</p>
          <div class="ticket-tiers">
            <div class="ticket-tier">
              <div>
                <strong>GENERAL FLOOR ACCESS</strong>
                <div class="label-mono">MAIN ROOM + SOUND SYSTEM</div>
              </div>
              <button class="btn-signal btn-signal--sm" type="button" data-reserve-pass>
                ${show.soldOut ? 'JOIN WAITLIST' : 'RESERVE'}
              </button>
            </div>
            <div class="ticket-tier">
              <div>
                <strong>BACKSTAGE BALCONY VIEW</strong>
                <div class="label-mono">PRIORITY ENTRY + LOUNGE</div>
              </div>
              <button class="btn-outline btn-outline--sm" type="button" data-reserve-pass>
                REQUEST PASS
              </button>
            </div>
          </div>
          <p class="newsletter-status" id="ticket-confirm-msg"></p>
        `;
      }
      openModal(ticketModal);
      return;
    }

    if (e.target.matches('[data-reserve-pass]')) {
      const msg = document.getElementById('ticket-confirm-msg');
      if (msg) {
        msg.textContent = 'PASS REQUEST LOGGED — CHECK YOUR PRIVATE ACCESS INBOX FOR RELEASE LINK.';
      }
      e.target.textContent = 'CONFIRMED ✓';
      return;
    }

    const dispatchTrigger = e.target.closest('[data-open-dispatch]');
    if (dispatchTrigger) {
      const item = DISPATCHES.find((d) => d.id === dispatchTrigger.dataset.openDispatch) || DISPATCHES[0];
      if (dispatchKicker) dispatchKicker.textContent = `${item.kicker} · ${item.date}`;
      if (dispatchBody) {
        dispatchBody.innerHTML = `
          <img src="${item.image}" alt="${item.title}" style="width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:4px;margin-bottom:18px;border:1px solid rgba(255,255,255,0.14);" />
          <h3>${item.title}</h3>
          ${item.body.map((p) => `<p>${p}</p>`).join('')}
        `;
      }
      openModal(dispatchModal);
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAllModals();
  });
}

function initFooterUtils() {
  const form = document.getElementById('newsletter-form');
  const email = document.getElementById('newsletter-email');
  const status = document.getElementById('newsletter-status');
  const clock = document.getElementById('london-clock');

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!email?.value.trim()) return;
    if (status) {
      status.textContent = `REGISTERED ${email.value.trim().toUpperCase()} — PRIVATE RELEASE LIST ACTIVE.`;
    }
    email.value = '';
  });

  const updateClock = () => {
    if (!clock) return;
    const now = new Date();
    const london = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/London',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(now);
    clock.textContent = `LONDON // ${london} UK`;
  };
  updateClock();
  setInterval(updateClock, 1000);
}

// Bootstrap Application
document.addEventListener('DOMContentLoaded', () => {
  initPreloader();
  initCustomCursor();
  initHeroParallaxAndCams();
  initMenuOverlay();
  initScrollRevealAndMarquee();
  initPortraitFlip();
  initTourAndModals();
  initFooterUtils();
  new GalleryExhibition();
  new VinylAudioEngine();
});
