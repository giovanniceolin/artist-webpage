import { GALLERY_PLATES } from './data.js';

export class GalleryExhibition {
  constructor() {
    this.activeFilter = 'all';
    this.isMonochrome = true;
    this.isRailMode = false;
    this.lightboxIdx = 0;
    this.filteredPlates = [...GALLERY_PLATES];

    this.els = {
      stage: document.getElementById('gallery-stage'),
      grid: document.getElementById('gallery-grid'),
      filters: document.getElementById('gallery-filters'),
      toneBtn: document.getElementById('tone-toggle-btn'),
      toneLabel: document.getElementById('tone-toggle-label'),
      viewGridBtn: document.getElementById('view-grid-btn'),
      viewRailBtn: document.getElementById('view-rail-btn'),
      filmstripHint: document.getElementById('filmstrip-hint'),
      lightbox: document.getElementById('lightbox'),
      lbBackdrop: document.getElementById('lightbox-backdrop'),
      lbImg: document.getElementById('lb-img'),
      lbPlateNum: document.getElementById('lb-plate-num'),
      lbVenue: document.getElementById('lb-venue'),
      lbTitle: document.getElementById('lb-title'),
      lbDesc: document.getElementById('lb-desc'),
      lbTags: document.getElementById('lb-tags'),
      lbStrip: document.getElementById('lb-strip'),
      lbPrev: document.getElementById('lb-prev-btn'),
      lbNext: document.getElementById('lb-next-btn'),
      lbClose: document.getElementById('lb-close-btn'),
      lbToneBtn: document.getElementById('lb-tone-btn'),
    };

    this.renderPlates();
    this.bindEvents();
  }

  getSpanClass(plate) {
    if (plate.span === 'wide') return 'plate-card--wide';
    if (plate.span === 'tall') return 'plate-card--tall';
    if (plate.span === 'half') return 'plate-card--half';
    return '';
  }

  renderPlates() {
    if (!this.els.grid) return;
    this.filteredPlates =
      this.activeFilter === 'all'
        ? [...GALLERY_PLATES]
        : GALLERY_PLATES.filter((p) => p.category === this.activeFilter);

    this.els.grid.innerHTML = this.filteredPlates
      .map(
        (plate, idx) => `
      <article
        class="plate-card ${this.getSpanClass(plate)}"
        data-plate-idx="${idx}"
        data-cursor="VIEW PLATE"
        tabindex="0"
        role="button"
        aria-label="Inspect ${plate.title}"
      >
        <div class="plate-card__media">
          <img src="${plate.src}" alt="${plate.title} — ${plate.venue}" loading="lazy" />
          <span class="plate-card__badge">${plate.plate} · ${plate.year}</span>
        </div>
        <footer class="plate-card__footer">
          <div>
            <h3 class="plate-card__title">${plate.title}</h3>
            <span class="plate-card__meta">${plate.venue}</span>
          </div>
          <span class="label-mono">↗</span>
        </footer>
      </article>`
      )
      .join('');
  }

  bindEvents() {
    this.els.filters?.addEventListener('click', (e) => {
      const btn = e.target.closest('.filter-pill');
      if (!btn) return;
      this.activeFilter = btn.dataset.filter;
      this.els.filters.querySelectorAll('.filter-pill').forEach((p) => p.classList.remove('is-active'));
      btn.classList.add('is-active');
      this.renderPlates();
    });

    this.els.toneBtn?.addEventListener('click', () => {
      this.isMonochrome = !this.isMonochrome;
      this.els.stage?.classList.toggle('is-monochrome', this.isMonochrome);
      this.els.toneBtn.classList.toggle('is-active', this.isMonochrome);
      if (this.els.toneLabel) {
        this.els.toneLabel.textContent = this.isMonochrome ? 'SILVER B&W' : 'RAW COLOR';
      }
      this.els.lightbox?.classList.toggle('is-mono', this.isMonochrome);
    });

    this.els.viewGridBtn?.addEventListener('click', () => this.setRailMode(false));
    this.els.viewRailBtn?.addEventListener('click', () => this.setRailMode(true));

    // 3D micro-tilt on cards + Lightbox click & keyboard
    this.els.grid?.addEventListener('click', (e) => {
      const card = e.target.closest('[data-plate-idx]');
      if (card) {
        this.openLightbox(Number(card.dataset.plateIdx));
      }
    });

    this.els.grid?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const card = e.target.closest('[data-plate-idx]');
        if (card) {
          e.preventDefault();
          this.openLightbox(Number(card.dataset.plateIdx));
        }
      }
    });

    // Smooth vertical wheel -> horizontal scroll in Filmstrip mode
    this.els.grid?.addEventListener(
      'wheel',
      (e) => {
        if (!this.isRailMode) return;
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
          e.preventDefault();
          this.els.grid.scrollLeft += e.deltaY * 1.1;
        }
      },
      { passive: false }
    );

    this.els.grid?.addEventListener('mousemove', (e) => {
      if (this.isRailMode) return;
      const card = e.target.closest('.plate-card');
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      card.style.transform = `perspective(900px) rotateY(${x * 4}deg) rotateX(${-y * 4}deg) translateY(-3px)`;
    });

    this.els.grid?.addEventListener(
      'mouseleave',
      (e) => {
        const card = e.target.closest?.('.plate-card');
        if (card) card.style.transform = '';
      },
      true
    );

    this.els.grid?.addEventListener('mouseout', (e) => {
      const card = e.target.closest('.plate-card');
      if (card && !card.contains(e.relatedTarget)) {
        card.style.transform = '';
      }
    });

    // Drag-to-scroll on Horizontal Filmstrip
    let isDragging = false;
    let startX = 0;
    let startScroll = 0;
    this.els.grid?.addEventListener('mousedown', (e) => {
      if (!this.isRailMode) return;
      isDragging = true;
      startX = e.pageX;
      startScroll = this.els.grid.scrollLeft;
    });
    window.addEventListener('mousemove', (e) => {
      if (!isDragging || !this.els.grid) return;
      this.els.grid.scrollLeft = startScroll - (e.pageX - startX) * 1.4;
    });
    window.addEventListener('mouseup', () => {
      isDragging = false;
    });

    // Lightbox controls
    this.els.lbClose?.addEventListener('click', () => this.closeLightbox());
    this.els.lbBackdrop?.addEventListener('click', () => this.closeLightbox());
    this.els.lbPrev?.addEventListener('click', () => this.stepLightbox(-1));
    this.els.lbNext?.addEventListener('click', () => this.stepLightbox(1));
    this.els.lbToneBtn?.addEventListener('click', () => {
      this.els.lightbox?.classList.toggle('is-mono');
    });

    window.addEventListener('keydown', (e) => {
      if (!this.els.lightbox?.classList.contains('is-open')) return;
      if (e.key === 'Escape') this.closeLightbox();
      if (e.key === 'ArrowLeft') this.stepLightbox(-1);
      if (e.key === 'ArrowRight') this.stepLightbox(1);
    });
  }

  setRailMode(rail) {
    this.isRailMode = rail;
    this.els.stage?.classList.toggle('is-rail', rail);
    this.els.viewGridBtn?.classList.toggle('is-active', !rail);
    this.els.viewRailBtn?.classList.toggle('is-active', rail);
    if (this.els.filmstripHint) {
      this.els.filmstripHint.hidden = !rail;
    }
  }

  openLightbox(idx) {
    this.lightboxIdx = idx;
    this.els.lightbox?.classList.toggle('is-mono', this.isMonochrome);
    this.updateLightboxContent();
    this.els.lightbox?.classList.add('is-open');
    this.els.lightbox?.setAttribute('aria-hidden', 'false');
    document.body.classList.add('is-modal-open');
  }

  closeLightbox() {
    this.els.lightbox?.classList.remove('is-open');
    this.els.lightbox?.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('is-modal-open');
  }

  stepLightbox(dir) {
    const len = this.filteredPlates.length;
    this.lightboxIdx = (this.lightboxIdx + dir + len) % len;
    this.updateLightboxContent();
  }

  updateLightboxContent() {
    const plate = this.filteredPlates[this.lightboxIdx];
    if (!plate) return;

    if (this.els.lbImg) {
      this.els.lbImg.src = plate.src;
      this.els.lbImg.alt = plate.title;
    }
    if (this.els.lbPlateNum) {
      this.els.lbPlateNum.textContent = `${plate.plate} · ${String(this.lightboxIdx + 1).padStart(2, '0')} / ${String(
        this.filteredPlates.length
      ).padStart(2, '0')}`;
    }
    if (this.els.lbVenue) this.els.lbVenue.textContent = `${plate.venue} — ${plate.year}`;
    if (this.els.lbTitle) this.els.lbTitle.textContent = plate.title;
    if (this.els.lbDesc) this.els.lbDesc.textContent = plate.desc;
    if (this.els.lbTags) {
      this.els.lbTags.innerHTML = plate.tags.map((t) => `<span>${t}</span>`).join('');
    }
    if (this.els.lbStrip) {
      this.els.lbStrip.innerHTML = this.filteredPlates
        .map(
          (p, i) => `
          <button class="lb-thumb ${i === this.lightboxIdx ? 'is-active' : ''}" type="button" data-lb-thumb="${i}" aria-label="${p.plate}">
            <img src="${p.src}" alt="" />
          </button>`
        )
        .join('');
      this.els.lbStrip.querySelectorAll('[data-lb-thumb]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.lightboxIdx = Number(btn.dataset.lbThumb);
          this.updateLightboxContent();
        });
      });
    }
  }
}
