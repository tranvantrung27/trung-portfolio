import assert from 'node:assert/strict';
import test from 'node:test';
import { projects } from '../js/config/content.js';
import { findProject, getProjectLinks, getProjectPageHref } from '../projects/project-links.js';

test('project cards link to unique, shareable detail pages', () => {
  const urls = projects.map(project => getProjectPageHref(project.slug));
  assert.equal(new Set(urls).size, projects.length);

  for (const [index, href] of urls.entries()) {
    const url = new URL(href, 'https://example.com/trung-portfolio/');
    assert.equal(url.pathname, '/trung-portfolio/projects/');
    assert.equal(findProject(projects, url.search), projects[index]);
  }

  assert.equal(findProject(projects, '?project=unknown'), undefined);
  assert.equal(findProject(projects, ''), undefined);
});

test('project links omit placeholders, unsupported protocols and unknown labels', () => {
  assert.deepEqual(getProjectLinks({
    demo: '#',
    github: '',
    website: 'javascript:void(0)',
    report: 'not a URL',
    other: 'https://example.com/',
  }), []);
  assert.deepEqual(getProjectLinks(), []);
});

test('each portfolio project exposes its actual reference', () => {
  assert.deepEqual(projects.map(project => getProjectLinks(project.links)), [
    [{ label: 'Xem mã nguồn trên GitHub', href: 'https://github.com/tranvantrung27/GMP-Leaf12-Benchmark' }],
    [{ label: 'Xem website', href: 'https://maxconst.pages.dev/' }],
    [{ label: 'Đọc báo cáo dự án', href: 'https://tranvantrung27.github.io/aws-report/' }],
  ]);
});

test('detail pages render external references in a new tab', async (t) => {
  for (const project of projects) {
    await t.test(project.title, async () => {
      const elements = new Map();
      const createElement = () => ({
        children: [],
        append(...children) { this.children.push(...children); },
        replaceChildren() { this.children = []; },
        get childElementCount() { return this.children.length; },
      });
      const originalDocument = globalThis.document;
      const originalWindow = globalThis.window;

      try {
        globalThis.document = {
          createElement,
          documentElement: {},
          querySelectorAll: () => [],
          getElementById(id) {
            if (!elements.has(id)) elements.set(id, createElement());
            return elements.get(id);
          },
        };
        globalThis.window = { location: { search: `?project=${project.slug}` } };

        await import(`../projects/project-page.js?case=${project.slug}`);

        const links = elements.get('project-links').children;
        const expected = getProjectLinks(project.links).map(link => link.href);
        if (project.slug === 'leafformer') expected.unshift('../assets/pdf/leafformer-iceba-2026.pdf');
        assert.deepEqual(links.map(link => link.href), expected);
        for (const link of links) {
          assert.equal(link.target, '_blank');
          assert.equal(link.rel, 'noopener');
        }
      } finally {
        if (originalDocument === undefined) delete globalThis.document;
        else globalThis.document = originalDocument;
        if (originalWindow === undefined) delete globalThis.window;
        else globalThis.window = originalWindow;
      }
    });
  }
});
