import assert from 'node:assert/strict';
import test from 'node:test';
import { UIManager } from '../js/ui/Navbar.js';

test('an incoming project fragment restores the section and activates Projects', () => {
  const original = {
    document: globalThis.document,
    window: globalThis.window,
    IntersectionObserver: globalThis.IntersectionObserver,
  };
  const listeners = new Map();
  const activeLinks = new Map();
  const positions = { about: 100, projects: 700 };
  let scrollOptions;

  const sections = Object.keys(positions).map(id => ({
    id,
    getBoundingClientRect: () => ({ top: positions[id] }),
    scrollIntoView(options) {
      assert.equal(id, 'projects');
      scrollOptions = options;
      positions.about = -500;
      positions.projects = 104;
      listeners.get('scroll')();
    },
  }));
  const links = sections.map(({ id }) => ({
    addEventListener() {},
    getAttribute: () => `#${id}`,
    classList: { toggle: (_, active) => activeLinks.set(id, active) },
  }));

  try {
    globalThis.document = {
      getElementById: () => null,
      querySelectorAll: selector => selector === 'main > section[id]' ? sections : links,
    };
    globalThis.window = {
      location: { hash: '#projects' },
      addEventListener: (event, listener) => listeners.set(event, listener),
    };
    globalThis.IntersectionObserver = class { observe() {} };

    new UIManager();

    assert.deepEqual(scrollOptions, { behavior: 'instant', block: 'start' });
    assert.equal(activeLinks.get('projects'), true);
    assert.equal(activeLinks.get('about'), false);
  } finally {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  }
});
