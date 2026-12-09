export type Lang = 'en' | 'zh';

const LANG_STORAGE_KEY = 'topgun1918_lang';

function loadInitialLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'zh' || saved === 'en') return saved;
  } catch {
    // Ignore storage errors
  }
  // Default language is English
  return 'en';
}

let currentLang: Lang = loadInitialLang();

export function getLang(): Lang {
  return currentLang;
}

export function isZh(): boolean {
  return currentLang === 'zh';
}

export function L(en: string, zh: string): string {
  return currentLang === 'zh' ? zh : en;
}

export function syncDomLocale(): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = currentLang === 'zh' ? 'zh-CN' : 'en';
  const titleEl = document.querySelector('#landscape-blocker .title');
  const descEl = document.querySelector('#landscape-blocker .desc');
  if (titleEl) {
    titleEl.textContent = L('Please Rotate to Portrait Mode', '请将手机旋转至竖屏游玩');
  }
  if (descEl) {
    descEl.textContent = L(
      'Top-Gun 1918 is designed for one-handed portrait combat (foldable square inner screens are supported; landscape is not).',
      'Top-Gun 1918 为竖屏单手空战设计（支持折叠屏展开后的近方形内屏，不支持横屏）。'
    );
  }
}

export function setLang(lang: Lang): void {
  currentLang = lang;
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage errors
  }
  syncDomLocale();
}

export function toggleLang(): Lang {
  const next: Lang = currentLang === 'en' ? 'zh' : 'en';
  setLang(next);
  return next;
}
