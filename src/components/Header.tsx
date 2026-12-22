import { useState } from 'react';
import { Globe, Menu, Moon, Sun, X } from 'lucide-react';
import type { CategoryRecord, Language, PageRoute, ThemeMode } from '../types';
import { COPY } from '../data/i18n';

export const LOGO_URL = '/assets/aistudio/file_0000000000b08211980d14e69171452c_0e863772.png';

interface HeaderProps {
  lang: Language;
  theme: ThemeMode;
  route: PageRoute;
  categories: CategoryRecord[];
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onNavigate: (route: PageRoute) => void;
}

export function Header({
  lang,
  theme,
  route,
  categories,
  onToggleLang,
  onToggleTheme,
  onNavigate,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const t = COPY[lang];

  const handleNav = (target: PageRoute) => {
    setMobileOpen(false);
    onNavigate(target);
  };

  const isActive = (page: PageRoute['page']) => route.page === page;

  return (
    <>
      {/* Slim non-sticky utility strip for language, theme, and category shortcuts */}
      <div className="hidden md:block bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-6 h-9 flex items-center justify-between gap-6 text-xs text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-4 overflow-hidden">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleNav({ page: 'category', categoryId: cat.id })}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer ${
                  route.page === 'category' && route.categoryId === cat.id
                    ? 'text-blue-700 dark:text-blue-400 font-semibold'
                    : ''
                }`}
              >
                {lang === 'bn' ? cat.nameBn : cat.nameEn}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={onToggleLang}
              className="inline-flex items-center gap-1.5 font-medium hover:text-blue-700 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-label="Switch language"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'English' : 'বাংলা'}</span>
            </button>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">|</span>
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center gap-1.5 font-medium hover:text-blue-700 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-label="Toggle color theme"
            >
              {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              <span>{theme === 'light' ? (lang === 'bn' ? 'ডার্ক মোড' : 'Dark') : (lang === 'bn' ? 'লাইট মোড' : 'Light')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Strict 3-zone sticky top navigation bar */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Logo */}
          <button
            type="button"
            onClick={() => handleNav({ page: 'home' })}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md"
            aria-label="DREAM APPLY BD Home"
          >
            <span className="inline-flex items-center bg-white rounded-md px-1.5 py-0.5 border border-slate-200/80 dark:border-slate-700">
              <img
                src={LOGO_URL}
                alt="DREAM APPLY BD"
                referrerPolicy="no-referrer"
                className="h-9 w-auto object-contain"
              />
            </span>
          </button>

          {/* Zone 2: 5 concise single-line navigation links */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-700 dark:text-slate-300">
            <button
              type="button"
              onClick={() => handleNav({ page: 'home' })}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                isActive('home')
                  ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400 font-semibold'
                  : 'border-transparent hover:text-blue-700 dark:hover:text-blue-400'
              }`}
            >
              {t.nav.home}
            </button>
            <button
              type="button"
              onClick={() => handleNav({ page: 'forms' })}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                isActive('forms') || isActive('category') || isActive('apply')
                  ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400 font-semibold'
                  : 'border-transparent hover:text-blue-700 dark:hover:text-blue-400'
              }`}
            >
              {t.nav.forms}
            </button>
            <button
              type="button"
              onClick={() => handleNav({ page: 'tracking' })}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                isActive('tracking')
                  ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400 font-semibold'
                  : 'border-transparent hover:text-blue-700 dark:hover:text-blue-400'
              }`}
            >
              {t.nav.tracking}
            </button>
            <button
              type="button"
              onClick={() => handleNav({ page: 'about' })}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                isActive('about')
                  ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400 font-semibold'
                  : 'border-transparent hover:text-blue-700 dark:hover:text-blue-400'
              }`}
            >
              {t.nav.about}
            </button>
            <button
              type="button"
              onClick={() => handleNav({ page: 'contact' })}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                isActive('contact')
                  ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400 font-semibold'
                  : 'border-transparent hover:text-blue-700 dark:hover:text-blue-400'
              }`}
            >
              {t.nav.contact}
            </button>
          </nav>

          {/* Zone 3: 1 primary action on desktop + mobile drawer button */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleNav({ page: 'admin' })}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              {t.nav.admin}
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-4 space-y-4">
            <div className="grid grid-cols-2 gap-2 text-sm font-medium">
              <button
                type="button"
                onClick={() => handleNav({ page: 'home' })}
                className="text-left px-3 py-2.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-900 text-slate-800 dark:text-slate-200"
              >
                {t.nav.home}
              </button>
              <button
                type="button"
                onClick={() => handleNav({ page: 'forms' })}
                className="text-left px-3 py-2.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-900 text-slate-800 dark:text-slate-200"
              >
                {t.nav.forms}
              </button>
              <button
                type="button"
                onClick={() => handleNav({ page: 'tracking' })}
                className="text-left px-3 py-2.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-900 text-slate-800 dark:text-slate-200"
              >
                {t.nav.tracking}
              </button>
              <button
                type="button"
                onClick={() => handleNav({ page: 'about' })}
                className="text-left px-3 py-2.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-900 text-slate-800 dark:text-slate-200"
              >
                {t.nav.about}
              </button>
              <button
                type="button"
                onClick={() => handleNav({ page: 'contact' })}
                className="text-left px-3 py-2.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-900 text-slate-800 dark:text-slate-200"
              >
                {t.nav.contact}
              </button>
              <button
                type="button"
                onClick={() => handleNav({ page: 'admin' })}
                className="text-left px-3 py-2.5 rounded-lg bg-blue-700 text-white font-semibold"
              >
                {t.nav.admin}
              </button>
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
              <p className="px-3 mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                {t.footer.categoriesTitle}
              </p>
              <div className="grid grid-cols-2 gap-1.5 text-sm">
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleNav({ page: 'category', categoryId: cat.id })}
                    className="text-left px-3 py-2 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900"
                  >
                    {lang === 'bn' ? cat.nameBn : cat.nameEn}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3 border-t border-slate-200 dark:border-slate-800 pt-3 px-1">
              <button
                type="button"
                onClick={onToggleLang}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-200"
              >
                <Globe className="w-4 h-4" />
                {lang === 'bn' ? 'English' : 'বাংলা'}
              </button>
              <button
                type="button"
                onClick={onToggleTheme}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-200"
              >
                {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                {theme === 'light' ? (lang === 'bn' ? 'ডার্ক' : 'Dark') : (lang === 'bn' ? 'লাইট' : 'Light')}
              </button>
            </div>
          </div>
        )}
      </header>
    </>
  );
}
