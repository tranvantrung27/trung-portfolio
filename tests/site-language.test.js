import assert from 'node:assert/strict';
import test from 'node:test';
import { detectSiteLanguage, initSiteLanguage } from '../js/config/site-language.js';
import { localizeProject } from '../js/config/project-translations.js';
import { projects } from '../js/config/content.js';

test('language detection uses the first supported browser preference', () => {
  assert.equal(detectSiteLanguage(['fr-FR', 'en-GB', 'vi-VN']), 'en');
  assert.equal(detectSiteLanguage(['vi-VN', 'en-US']), 'vi');
  assert.equal(detectSiteLanguage(['ja-JP']), 'vi');
});

test('switching language gives project copy a stable project URL', () => {
  const parking = projects.find(project => project.slug === 'bai-do-xe-thong-minh');
  const english = localizeProject(parking, 'en');
  assert.equal(english.title, 'Smart Parking System');
  assert.equal(english.slug, parking.slug);
  assert.equal(localizeProject(parking, 'vi').title, 'Hệ thống bãi đỗ xe thông minh');
});

test('language buttons toggle immediately, update together and save the choice', () => {
  const originalWindow = globalThis.window;
  const originalDocument = globalThis.document;
  const storage = new Map();
  const buttons = Array.from({ length: 2 }, () => {
    const code = {};
    return {
      dataset: {},
      code,
      querySelector: () => code,
      setAttribute(_, value) { this.label = value; },
      addEventListener(event, listener) {
        assert.equal(event, 'click');
        this.click = listener;
      },
    };
  });
  try {
    globalThis.window = {
      localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
      navigator: { languages: ['vi-VN'] },
    };
    globalThis.document = {
      querySelectorAll: selector => selector === '[data-language-switch]' ? buttons : [],
      documentElement: {},
    };
    initSiteLanguage({}, () => {});
    assert.equal(buttons[0].code.textContent, 'VI');
    buttons[0].click();
    assert.equal(document.documentElement.lang, 'en');
    assert.equal(buttons[1].code.textContent, 'EN');
    assert.equal(buttons[1].label, 'Switch to Vietnamese');
    buttons[1].click();
    assert.equal(buttons[0].dataset.language, 'vi');
    assert.equal(storage.get('trung-portfolio-language'), 'vi');
  } finally {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});
