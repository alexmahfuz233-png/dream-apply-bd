import { useMemo, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import type { CategoryRecord, FormConfigRecord, Language, PageRoute } from '../types';
import { COPY } from '../data/i18n';

interface FormsCatalogPageProps {
  lang: Language;
  categories: CategoryRecord[];
  forms: FormConfigRecord[];
  initialCategoryId?: string;
  initialSearch?: string;
  onNavigate: (route: PageRoute) => void;
}

export function FormsCatalogPage({
  lang,
  categories,
  forms,
  initialCategoryId,
  initialSearch = '',
  onNavigate,
}: FormsCatalogPageProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategoryId || 'all');
  const [search, setSearch] = useState<string>(initialSearch);
  const t = COPY[lang];

  const activeCategories = useMemo(
    () => categories.filter((c) => c.active).sort((a, b) => a.order - b.order),
    [categories]
  );

  const currentCat = activeCategories.find((c) => c.id === selectedCategory);

  const filteredForms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return forms.filter((form) => {
      if (!form.active) return false;
      if (selectedCategory !== 'all' && form.categoryId !== selectedCategory) return false;
      if (!q) return true;
      return (
        form.titleBn.toLowerCase().includes(q) ||
        form.titleEn.toLowerCase().includes(q) ||
        form.descriptionBn.toLowerCase().includes(q) ||
        form.descriptionEn.toLowerCase().includes(q) ||
        form.categoryId.toLowerCase().includes(q)
      );
    });
  }, [forms, selectedCategory, search]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
          DREAM APPLY BD · {t.nav.forms}
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white">
          {currentCat
            ? lang === 'bn'
              ? currentCat.nameBn
              : currentCat.nameEn
            : lang === 'bn'
              ? 'সকল আবেদন ফর্ম'
              : 'All Application Forms'}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl">
          {currentCat
            ? lang === 'bn'
              ? currentCat.descriptionBn
              : currentCat.descriptionEn
            : lang === 'bn'
              ? 'আপনার প্রয়োজনীয় বিভাগ নির্বাচন করুন অথবা সরাসরি ফর্মের নাম লিখে খুঁজুন।'
              : 'Filter by category or search directly by form title.'}
        </p>
      </div>

      {/* Interactive Search & Category Filter Tabs */}
      <div className="space-y-4">
        <div className="relative max-w-xl">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.hero.searchPlaceholder}
            className="w-full pl-10 pr-10 py-3 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2 p-1.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-fit max-w-full">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {lang === 'bn' ? 'সকল বিভাগ' : 'All Categories'}
          </button>
          {activeCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === cat.id
                  ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {lang === 'bn' ? cat.nameBn : cat.nameEn}
            </button>
          ))}
        </div>
      </div>

      {/* Results Count */}
      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
        {filteredForms.length} {lang === 'bn' ? 'টি আবেদন ফর্ম পাওয়া গেছে' : 'application forms found'}
      </p>

      {/* Form Cards Grid */}
      {filteredForms.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center space-y-3">
          <p className="text-base font-semibold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'কোনো ফর্ম পাওয়া যায়নি' : 'No matching forms found'}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'অন্য কোনো কীওয়ার্ড দিয়ে খুঁজুন অথবা সব বিভাগ নির্বাচন করুন।'
              : 'Try another keyword or reset to All Categories.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setSelectedCategory('all');
            }}
            className="mt-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
          >
            {lang === 'bn' ? 'ফিল্টার রিসেট করুন' : 'Reset Filters'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredForms.map((form) => {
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
                    {lang === 'bn' ? form.feeTextBn : form.feeTextEn}
                  </p>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    {lang === 'bn' ? form.titleBn : form.titleEn}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                    {lang === 'bn' ? form.descriptionBn : form.descriptionEn}
                  </p>
                </div>
                <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {lang === 'bn' ? 'শেষ তারিখ:' : 'Deadline:'} {form.deadline}
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'apply', formId: form.id })}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t.sections.applyNow}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
