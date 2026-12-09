const STORAGE_KEY = 'trung-portfolio-language';
const supported = new Set(['vi', 'en']);

export function detectSiteLanguage(languages = []) {
  for (const locale of languages) {
    const language = locale.toLowerCase().split('-')[0];
    if (supported.has(language)) return language;
  }
  return 'vi';
}

export function initSiteLanguage(strings, render) {
  let language;
  try {
    language = window.localStorage?.getItem(STORAGE_KEY);
  } catch {
    // Browser storage may be disabled.
  }
  if (!supported.has(language)) {
    language = detectSiteLanguage(window.navigator?.languages ?? []);
  }

  const buttons = document.querySelectorAll('[data-language-switch]');
  const textNodes = document.querySelectorAll('[data-i18n]');
  const labels = document.querySelectorAll('[data-i18n-label]');
  const titles = document.querySelectorAll('[data-i18n-title]');
  const descriptions = document.querySelectorAll('[data-i18n-content]');
  const translate = key => strings[key]?.[language === 'en' ? 1 : 0] ?? '';
  const apply = () => {
    document.documentElement.lang = language;
    for (const node of textNodes) node.textContent = translate(node.dataset.i18n);
    for (const node of labels) node.setAttribute('aria-label', translate(node.dataset.i18nLabel));
    for (const node of titles) node.setAttribute('title', translate(node.dataset.i18nTitle));
    for (const node of descriptions) node.setAttribute('content', translate(node.dataset.i18nContent));
    for (const button of buttons) {
      button.dataset.language = language;
      button.querySelector('.language-code').textContent = language.toUpperCase();
      const action = language === 'vi' ? 'Đổi sang tiếng Anh' : 'Switch to Vietnamese';
      button.setAttribute('aria-label', action);
      button.title = action;
    }
    render(language, translate);
  };
  for (const button of buttons) {
    button.addEventListener('click', () => {
      language = language === 'vi' ? 'en' : 'vi';
      try {
        window.localStorage?.setItem(STORAGE_KEY, language);
      } catch {
        // Keep the selection for the current page.
      }
      apply();
    });
  }
  apply();
}
