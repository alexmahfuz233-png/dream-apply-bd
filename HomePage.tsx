import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Briefcase,
  CalendarDays,
  FileText,
  GraduationCap,
  Search,
  Share2,
  Trophy,
} from 'lucide-react';
import type { CategoryRecord, FormConfigRecord, Language, NoticeRecord, PageRoute } from '../types';
import { COPY } from '../data/i18n';
import { formatTimestamp } from '../lib/firebase';

const HERO_IMAGE = '/src/assets/images/hero_portal_banner_1797614354171.jpg';
const CATEGORY_IMAGES: Record<string, string> = {
  education: '/src/assets/images/category_education_1797614353730.jpg',
  sports: '/src/assets/images/category_sports_1797614354953.jpg',
  jobs: '/src/assets/images/category_jobs_1797614356093.jpg',
};

function CategoryIcon({ icon, className }: { icon: string; className?: string }) {
  switch (icon) {
    case 'GraduationCap':
      return <GraduationCap className={className} />;
    case 'Trophy':
      return <Trophy className={className} />;
    case 'Share2':
      return <Share2 className={className} />;
    case 'Briefcase':
      return <Briefcase className={className} />;
    case 'CalendarDays':
      return <CalendarDays className={className} />;
    default:
      return <FileText className={className} />;
  }
}

interface HomePageProps {
  lang: Language;
  categories: CategoryRecord[];
  forms: FormConfigRecord[];
  notices: NoticeRecord[];
  onNavigate: (route: PageRoute) => void;
}

export function HomePage({ lang, categories, forms, notices, onNavigate }: HomePageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [trackInput, setTrackInput] = useState('');
  const t = COPY[lang];

  const activeCategories = categories.filter((c) => c.active).sort((a, b) => a.order - b.order);
  const activeForms = forms.filter((f) => f.active);
  const popularForms = activeForms.filter((f) => f.popular).slice(0, 6);
  const activeNotices = notices.filter((n) => n.active).slice(0, 4);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    onNavigate({ page: 'forms', search: searchQuery.trim() });
  };

  const handleQuickTrack = (e: FormEvent) => {
    e.preventDefault();
    onNavigate({ page: 'tracking', initialId: trackInput.trim().toUpperCase() });
  };

  return (
    <div className="space-y-20 pb-8">
      {/* Hero Split Section */}
      <section className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <div className="space-y-3">
              <p className="text-sm font-semibold text-blue-700 dark:text-blue-400">
                DREAM APPLY BD · {t.taglineLocal}
              </p>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight font-display">
                {t.hero.title}
              </h1>
              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                {t.hero.subtitle}
              </p>
            </div>

            {/* Hero Form Search */}
            <form onSubmit={handleSearch} className="max-w-xl flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.hero.searchPlaceholder}
                  className="w-full pl-10 pr-4 py-3 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
              </div>
              <button
                type="submit"
                className="px-6 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.hero.searchBtn}
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={() => onNavigate({ page: 'forms' })}
                className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                {t.hero.primaryCta}
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'tracking' })}
                className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer"
              >
                {t.hero.secondaryCta}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative h-64 sm:h-80 lg:h-full min-h-[280px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-blue-900 to-blue-700">
              <img
                src={HERO_IMAGE}
                alt="DREAM APPLY BD online application portal"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/15 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 text-white">
                <p className="text-xs font-medium text-blue-200 mb-1">
                  {activeCategories.length} {lang === 'bn' ? 'টি বিভাগ' : 'Categories'} · {activeForms.length} {lang === 'bn' ? 'টি ফর্ম' : 'Forms'}
                </p>
                <p className="text-base font-semibold leading-snug">
                  {lang === 'bn'
                    ? 'একটি ইউনিক আইডি দিয়ে প্রতিটি আবেদনের অবস্থা যাচাই করুন'
                    : 'Track every submitted application with a unique ID'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Full-width compact key metrics row */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 -mt-12">
        <div className="grid grid-cols-2 lg:grid-cols-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
          <div className="p-6">
            <p className="text-2xl sm:text-3xl font-bold text-blue-700 dark:text-blue-400 font-mono tabular-nums">
              {activeCategories.length}
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              {lang === 'bn' ? 'মূল ক্যাটাগরি' : 'Application Categories'}
            </p>
          </div>
          <div className="p-6">
            <p className="text-2xl sm:text-3xl font-bold text-blue-700 dark:text-blue-400 font-mono tabular-nums">
              {activeForms.length}
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              {lang === 'bn' ? 'সক্রিয় অনলাইন ফর্ম' : 'Active Online Forms'}
            </p>
          </div>
          <div className="p-6">
            <p className="text-2xl sm:text-3xl font-bold text-blue-700 dark:text-blue-400 font-mono tabular-nums">
              64
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              {lang === 'bn' ? 'জেলা জুড়ে সেবা' : 'Districts Supported'}
            </p>
          </div>
          <div className="p-6">
            <p className="text-2xl sm:text-3xl font-bold text-blue-700 dark:text-blue-400 font-mono tabular-nums">
              24/7
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              {lang === 'bn' ? 'অনলাইন ট্র্যাকিং' : 'Online Tracking'}
            </p>
          </div>
        </div>
      </section>

      {/* Application Categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              {t.sections.categories}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-1.5">
              {t.sections.categoriesSub}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'forms' })}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.sections.viewAll}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {activeCategories.map((cat) => {
            const count = activeForms.filter((f) => f.categoryId === cat.id).length;
            const photo = CATEGORY_IMAGES[cat.id];
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onNavigate({ page: 'category', categoryId: cat.id })}
                className="group text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden hover:border-blue-400 dark:hover:border-blue-500 transition-colors cursor-pointer flex flex-col"
              >
                {photo ? (
                  <div className="h-44 w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                    <img
                      src={photo}
                      alt={lang === 'bn' ? cat.nameBn : cat.nameEn}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  </div>
                ) : (
                  <div className="h-44 w-full bg-gradient-to-br from-blue-50 via-white to-slate-100 dark:from-slate-800 dark:via-slate-900 dark:to-blue-950/60 flex items-center justify-center border-b border-slate-100 dark:border-slate-800">
                    <div className="w-16 h-16 rounded-2xl bg-blue-700/10 dark:bg-blue-500/15 text-blue-700 dark:text-blue-400 flex items-center justify-center">
                      <CategoryIcon icon={cat.icon} className="w-8 h-8" />
                    </div>
                  </div>
                )}
                <div className="p-6 flex-1 flex flex-col">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums mb-1.5">
                    {count} {t.sections.formsCount}
                  </p>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                    {lang === 'bn' ? cat.nameBn : cat.nameEn}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed flex-1">
                    {lang === 'bn' ? cat.descriptionBn : cat.descriptionEn}
                  </p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 dark:text-blue-400">
                    {lang === 'bn' ? 'ফর্মগুলো দেখুন' : 'Explore forms'}
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Popular Application Forms */}
      <section className="bg-slate-100/70 dark:bg-slate-900/50 border-y border-slate-200 dark:border-slate-800 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                {t.sections.popular}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-1.5">
                {t.sections.popularSub}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'forms' })}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.sections.viewAll}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {popularForms.map((form) => {
              const cat = activeCategories.find((c) => c.id === form.categoryId);
              return (
                <div
                  key={form.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between hover:border-blue-400 dark:hover:border-blue-500 transition-colors"
                >
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                      {cat ? (lang === 'bn' ? cat.nameBn : cat.nameEn) : form.categoryId}
                      <span aria-hidden="true"> · </span>
                      <span>{lang === 'bn' ? form.feeTextBn : form.feeTextEn}</span>
                    </p>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                      {lang === 'bn' ? form.titleBn : form.titleEn}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                      {lang === 'bn' ? form.descriptionBn : form.descriptionEn}
                    </p>
                  </div>
                  <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                    <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {lang === 'bn' ? 'সময়সীমা:' : 'Deadline:'} {form.deadline}
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate({ page: 'apply', formId: form.id })}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {t.sections.applyNow}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Notices & Quick Track Split */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7 space-y-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              {t.sections.notices}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-1">
              {t.sections.noticesSub}
            </p>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
            {activeNotices.map((notice) => (
              <article key={notice.id} className="py-5 space-y-1.5">
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {notice.category}
                  <span aria-hidden="true"> · </span>
                  {formatTimestamp(notice.publishedAt, lang)}
                  {notice.important && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span className="font-semibold text-blue-700 dark:text-blue-400">
                        {lang === 'bn' ? 'গুরুত্বপূর্ণ' : 'Important'}
                      </span>
                    </>
                  )}
                </p>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {lang === 'bn' ? notice.titleBn : notice.titleEn}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {lang === 'bn' ? notice.bodyBn : notice.bodyEn}
                </p>
              </article>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="bg-blue-700 dark:bg-blue-900 text-white rounded-xl p-8 space-y-5">
            <h2 className="text-2xl font-bold">{t.tracking.title}</h2>
            <p className="text-sm text-blue-100 leading-relaxed">{t.tracking.subtitle}</p>
            <form onSubmit={handleQuickTrack} className="space-y-3 pt-1">
              <label htmlFor="quick-track-id" className="block text-xs font-medium text-blue-100">
                {t.tracking.inputLabel}
              </label>
              <input
                id="quick-track-id"
                type="text"
                value={trackInput}
                onChange={(e) => setTrackInput(e.target.value)}
                placeholder={t.tracking.inputPlaceholder}
                className="w-full px-4 py-3 text-sm font-mono rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-300"
              />
              <button
                type="submit"
                className="w-full py-3 px-4 text-sm font-semibold bg-slate-950 hover:bg-slate-900 text-white rounded-lg transition-colors cursor-pointer"
              >
                {t.tracking.checkBtn}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* How to Apply */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="mb-8">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            {t.sections.howToApply}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-1.5">
            {t.sections.howToApplySub}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {t.steps.map((step, idx) => (
            <div
              key={step.title}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3"
            >
              <p className="text-sm font-mono font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                0{idx + 1}.
              </p>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">{step.title}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {step.desc}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
