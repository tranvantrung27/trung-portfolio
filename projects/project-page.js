import { projects } from '../js/config/content.js';
import { findProject, getProjectLinks } from './project-links.js';
import { renderLeafReport } from './leafformer-report.js';
import { initSiteLanguage } from '../js/config/site-language.js';
import { localizeProject } from '../js/config/project-translations.js';
import { projectPageStrings } from './project-page-translations.js';

const project = findProject(projects, window.location.search);

initSiteLanguage(projectPageStrings, (language, translate) => {
  if (project) {
    renderProject(localizeProject(project, language), language, translate);
  } else {
    document.title = `${translate('pageTitle')} | Trần Văn Trung`;
    document.getElementById('project-unavailable').hidden = false;
  }
});

function renderProject(project, language, translate) {
  document.title = `${project.title} | Trần Văn Trung`;
  document.getElementById('project-title').textContent = project.title;
  document.getElementById('project-role').textContent = project.role;
  document.getElementById('project-summary').textContent = project.desc;
  document.getElementById('project-contribution').textContent = project.contribution;

  if (project.outcome) {
    document.getElementById('project-outcome').textContent = project.outcome;
    document.getElementById('outcome').hidden = false;
  }

  const metrics = document.getElementById('project-metrics');
  metrics.replaceChildren();
  for (const metric of project.metrics ?? []) {
    const item = document.createElement('div');
    const label = document.createElement('dt');
    const value = document.createElement('dd');
    label.textContent = metric.label;
    value.textContent = metric.value;
    item.append(label, value);
    metrics.append(item);
  }
  metrics.hidden = !metrics.childElementCount;
  if (project.slug === 'leafformer') renderLeafReport(document.getElementById('research-report'), language);

  const technologies = document.getElementById('project-technologies');
  technologies.replaceChildren();
  for (const technology of project.tech) {
    const item = document.createElement('li');
    item.textContent = technology;
    technologies.append(item);
  }

  const links = document.getElementById('project-links');
  links.replaceChildren();
  const references = getProjectLinks(project.links, language);
  if (project.paper) references.unshift({ ...project.paper, label: translate('paper') });
  for (const { href, label } of references) {
    const link = document.createElement('a');
    link.href = href;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = label;
    links.append(link);
  }
  links.hidden = !links.childElementCount;
  document.getElementById('project').hidden = false;
}
