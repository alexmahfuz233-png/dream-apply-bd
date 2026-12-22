import type { CategoryRecord, Language, PageRoute } from '../types';
import { COPY } from '../data/i18n';
import { LOGO_URL } from './Header';

interface FooterProps {
  lang: Language;
  categories: CategoryRecord[];
  onNavigate: (route: PageRoute) => void;
}

export function Footer({ lang, categories, onNavigate }: FooterProps) {
  const t = COPY[lang];

  return (
    <footer className="bg-slate-900 dark:bg-slate-950 text-slate-300 border-t border-slate-800 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 md:grid-cols-4 gap-10">
        <div className="md:col-span-1 space-y-4">
          <div className="inline-flex bg-white rounded-lg px-2.5 py-1.5">
            <img
              src={LOGO_URL}
              alt="DREAM APPLY BD"
              referrerPolicy="no-referrer"
              className="h-10 w-auto object-contain"
            />
          </div>
          <p className="text-sm leading-relaxed text-slate-400">{t.footer.desc}</p>
          <p className="text-xs text-slate-400 font-medium">{t.tagline}</p>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-white mb-4">{t.footer.quickLinks}</h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <button type="button" onClick={() => onNavigate({ page: 'home' })} className="hover:text-white transition-colors cursor-pointer">
                {t.nav.home}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate({ page: 'forms' })} className="hover:text-white transition-colors cursor-pointer">
                {t.nav.forms}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate({ page: 'tracking' })} className="hover:text-white transition-colors cursor-pointer">
                {t.nav.tracking}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate({ page: 'about' })} className="hover:text-white transition-colors cursor-pointer">
                {t.nav.about}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate({ page: 'contact' })} className="hover:text-white transition-colors cursor-pointer">
                {t.nav.contact}
              </button>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-white mb-4">{t.footer.categoriesTitle}</h3>
          <ul className="space-y-2.5 text-sm">
            {categories.map((cat) => (
              <li key={cat.id}>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'category', categoryId: cat.id })}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {lang === 'bn' ? cat.nameBn : cat.nameEn}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-white mb-4">{t.footer.legalTitle}</h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <button type="button" onClick={() => onNavigate({ page: 'privacy' })} className="hover:text-white transition-colors cursor-pointer">
                {t.nav.privacy}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate({ page: 'terms' })} className="hover:text-white transition-colors cursor-pointer">
                {t.nav.terms}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate({ page: 'admin' })} className="hover:text-white transition-colors cursor-pointer">
                {t.nav.admin}
              </button>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <p>{t.footer.rights}</p>
          <p>DREAM APPLY BD · {t.tagline}</p>
        </div>
      </div>
    </footer>
  );
}
