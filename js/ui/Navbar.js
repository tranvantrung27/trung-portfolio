/**
 * UIManager — Smooth scroll, navbar active state, and hamburger toggle.
 */
export class UIManager {
  constructor() {
    this.navToggle = document.getElementById('navToggle');
    this.navLinks = document.getElementById('navLinks');
    this.links = document.querySelectorAll('.nav-link, .nav-cta-btn');
    this.sections = document.querySelectorAll('main > section[id]');
    this.init();
  }

  init() {
    this.initSmoothScroll();
    this.initSectionTracking();
    this.initHamburger();

    // The fragment can be reached before the project and skill cards are rendered.
    const section = [...this.sections].find(section => `#${section.id}` === window.location.hash);
    if (section) section.scrollIntoView({ behavior: 'instant', block: 'start' });
  }

  initSmoothScroll() {
    this.links.forEach((link) => {
      link.addEventListener('click', (e) => {
        const href = link.getAttribute('href');
        if (!href.startsWith('#')) return; // Allow external links
        
        e.preventDefault();
        const targetId = href.substring(1);
        const target = document.getElementById(targetId);
        
        if (target) {
          const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          target.scrollIntoView({ behavior: reducedMotion ? 'instant' : 'smooth', block: 'start' });
          // Update URL hash without jump
          window.history.pushState(null, null, `#${targetId}`);
        }
        this.closeMenu();
      });
    });
  }

  initSectionTracking() {
    const visibility = new IntersectionObserver(entries => {
      for (const entry of entries) {
        entry.target.classList.toggle('visible', entry.isIntersecting);
      }
    }, { rootMargin: '40px 0px' });
    this.sections.forEach(section => visibility.observe(section));

    const updateActiveLink = () => {
      let current = '';
      for (const section of this.sections) {
        if (section.getBoundingClientRect().top <= 200) current = section.id;
      }
      this.links.forEach((link) => {
        link.classList.toggle(
          'active',
          link.getAttribute('href') === `#${current}`
        );
      });
    };
    window.addEventListener('scroll', updateActiveLink, { passive: true });
    window.addEventListener('resize', updateActiveLink);
    updateActiveLink();
  }

  initHamburger() {
    if (!this.navToggle || !this.navLinks) return;

    this.navToggle.addEventListener('click', () => {
      this.navToggle.classList.toggle('active');
      this.navLinks.classList.toggle('open');
      document.body.style.overflow = this.navLinks.classList.contains('open') ? 'hidden' : '';
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('nav')) {
        this.closeMenu();
      }
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 768) {
        this.closeMenu();
      }
    });
  }

  closeMenu() {
    if (!this.navToggle || !this.navLinks) return;
    this.navToggle.classList.remove('active');
    if (this.navLinks.classList.contains('open')) {
      this.navLinks.classList.remove('open');
      document.body.style.overflow = '';
    }
  }
}
