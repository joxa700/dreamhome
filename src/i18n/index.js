import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import uz from './locales/uz.json';

export const LANGUAGES = ['uz', 'ru', 'en'];

/*
 * Uzbek is in the main bundle (default and fallback language). The others are
 * loaded when they are needed: at the start if the visitor chose one, or on a switch.
 */
const LOADERS = {
  ru: () => import('./locales/ru.json'),
  en: () => import('./locales/en.json'),
};

const lazyLocales = {
  type: 'backend',
  read(lng, _namespace, done) {
    if (!LOADERS[lng]) return done(null, {});
    LOADERS[lng]().then(
      (m) => done(null, m.default),
      (error) => done(error, null)
    );
  },
};

/** All languages at once: for the Excel import, and so that switching the language is instant. */
export const loadAllLanguages = () =>
  Promise.all(
    Object.entries(LOADERS).map(async ([lng, load]) => {
      if (i18n.hasResourceBundle(lng, 'translation')) return;
      const { default: texts } = await load();
      i18n.addResourceBundle(lng, 'translation', texts);
    })
  );

const syncHtmlLang = (lng) => {
  document.documentElement.lang = lng;
};
i18n.on('languageChanged', syncHtmlLang);

/** Resolves when the texts of the current language are in. */
export const i18nReady = i18n
  .use(lazyLocales)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      uz: { translation: uz },
    },
    partialBundledLanguages: true,
    initAsync: false,
    react: { useSuspense: false },
    fallbackLng: 'uz',
    supportedLngs: LANGUAGES,
    nonExplicitSupportedLngs: true,
    load: 'languageOnly',
    // Only remember the user's explicit choice; default is always Uzbek.
    detection: {
      order: ['localStorage'],
      lookupLocalStorage: 'dh_lang',
      caches: ['localStorage'],
    },
    interpolation: { escapeValue: false },
    returnNull: false,
  })
  .catch(() => {}) // Uzbek still works
  .then(() => syncHtmlLang(i18n.resolvedLanguage || 'uz'));

export default i18n;
