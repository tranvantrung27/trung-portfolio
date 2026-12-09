import { social, projects } from '../config/content.js';
import { localizeProject } from '../config/project-translations.js';
import { getProjectPageHref } from '../../projects/project-links.js';

/**
 * Renders all dynamic content from content.js into the DOM.
 * HTML contains only structural shells — data comes from config.
 */
export function renderContent(language, translate) {
  const localized = projects.map(project => localizeProject(project, language));
  renderProjects(localized, translate);
  renderSkills(localized);
  renderContact(language);
  renderFooter(translate('copyright'));
}

function renderProjects(projects, translate) {
  const grid = document.querySelector('.project-grid');
  if (!grid) return;
  grid.innerHTML = '';

  projects.forEach(project => {
    const card = document.createElement('article');
    card.className = project.featured ? 'project-card project-card-featured' : 'project-card';
    const metric = project.featured ? project.metrics?.[0] : null;

    card.innerHTML = `
      ${project.slug === 'leafformer' ? `<button type="button" class="leaf-preview" aria-label="${translate('leafPreview')}" aria-pressed="false"><span>Score-CAM</span></button>` : ''}
      <div class="project-body">
        <p class="project-role">${project.role}</p>
        <h3>${project.title}</h3>
        <p>${project.desc}</p>
        ${metric ? `<p class="project-metric"><strong>${metric.value}</strong> ${metric.label}</p>` : ''}
      </div>
      <a class="project-details" href="${getProjectPageHref(project.slug)}" aria-label="${translate('details')} ${project.title}"><span aria-hidden="true">→</span></a>
    `;
    const preview = card.querySelector('.leaf-preview');
    preview?.addEventListener('click', () => {
      preview.setAttribute('aria-pressed', String(preview.getAttribute('aria-pressed') !== 'true'));
    });
    grid.appendChild(card);
  });
}

function renderSkills(projects) {
  const container = document.querySelector('.skills-container');
  if (!container) return;
  container.innerHTML = projects.map(project => `
    <article class="skill-row">
      <h3>${project.domain}</h3>
      <div><p>${project.tech.join(' · ')}</p>
        <a href="${getProjectPageHref(project.slug)}">${project.title} →</a>
      </div>
    </article>
  `).join('');
}

function renderContact(language) {
  const aboutCV = document.getElementById('about-cv');
  if (aboutCV) aboutCV.href = language === 'en' ? './assets/pdf/trung-cv-ai-en.pdf' : './assets/pdf/trung-cv.pdf';
  const section = document.querySelector('#contact');
  if (!section) return;

  const ctaBtn = section.querySelector('.cta-btn');
  if (ctaBtn) {
    ctaBtn.href = `mailto:${social.email}`;
    ctaBtn.textContent = social.email;
  }
}

function renderFooter(copyright) {
  const footerEl = document.querySelector('#footer');
  if (!footerEl) return;

  const linksContainer = footerEl.querySelector('.footer-links');
  if (linksContainer) {
    linksContainer.innerHTML = '';

    if (social.github) {
      linksContainer.appendChild(createSocialLink(
        social.github,
        `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/></svg>`,
        'GitHub',
        true
      ));
    }

    if (social.email) {
      linksContainer.appendChild(createSocialLink(
        `mailto:${social.email}`,
        `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>`,
        'Email',
        false
      ));
    }

    if (social.linkedin) {
      linksContainer.appendChild(createSocialLink(
        social.linkedin,
        `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/></svg>`,
        'LinkedIn',
        true
      ));
    }
  }

  const copy = footerEl.querySelector('.footer-copy');
  if (copy) copy.textContent = `© ${new Date().getFullYear()} Trung. ${copyright}`;
}

function createSocialLink(href, svgIcon, label, external) {
  const a = document.createElement('a');
  a.href = href;
  if (external) {
    a.target = '_blank';
    a.rel = 'noopener';
  }
  a.innerHTML = `${svgIcon}<span>${label}</span>`;
  return a;
}
