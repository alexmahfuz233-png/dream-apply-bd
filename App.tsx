import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import type {
  CategoryRecord,
  FormConfigRecord,
  Language,
  NoticeRecord,
  PageRoute,
  PublicSettingRecord,
  ThemeMode,
} from './types';
import { auth, db, testConnection } from './lib/firebase';
import { DEFAULT_CATEGORIES, DEFAULT_FORMS, DEFAULT_NOTICES } from './data/defaultCatalog';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { HomePage } from './components/HomePage';
import { FormsCatalogPage } from './components/FormsCatalogPage';
import { ApplicationFormPage } from './components/ApplicationFormPage';
import { TrackingPage } from './components/TrackingPage';
import { AboutPage, ContactPage, PrivacyPolicyPage, TermsPage } from './components/StaticPages';
import { AdminDashboard } from './components/AdminDashboard';

export default function App() {
  const [lang, setLang] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('dab_lang');
      return saved === 'en' ? 'en' : 'bn';
    } catch {
      return 'bn';
    }
  });

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('dab_theme');
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [route, setRoute] = useState<PageRoute>({ page: 'home' });
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [categories, setCategories] = useState<CategoryRecord[]>(DEFAULT_CATEGORIES);
  const [forms, setForms] = useState<FormConfigRecord[]>(DEFAULT_FORMS);
  const [notices, setNotices] = useState<NoticeRecord[]>(DEFAULT_NOTICES);
  const [publicSettings, setPublicSettings] = useState<PublicSettingRecord | null>(null);

  // Sync Tailwind v4 dark class & HTML lang attribute
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('dab_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem('dab_lang', lang);
    } catch {
      // ignore
    }
  }, [lang]);

  // Startup connection check & Auth state gate + /users/{uid} profile upsert
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        const profilePayload: Record<string, unknown> = {
          uid: currentUser.uid,
          updatedAt: serverTimestamp(),
        };
        if (currentUser.displayName) {
          profilePayload.displayName = currentUser.displayName.slice(0, 120);
        }
        if (currentUser.email) {
          profilePayload.email = currentUser.email.slice(0, 160);
        }
        void setDoc(doc(db, 'users', currentUser.uid), profilePayload, { merge: true }).catch(
          (err) => {
            console.warn('Could not sync user profile:', err);
          }
        );
      }
    });
    return unsub;
  }, []);

  // Load public active catalog & public site settings from Firestore
  const loadCatalog = useCallback(async () => {
    const [catRes, formRes, noticeRes, pubSettingRes] = await Promise.allSettled([
      getDocs(query(collection(db, 'categories'), where('active', '==', true), limit(50))),
      getDocs(query(collection(db, 'forms'), where('active', '==', true), limit(150))),
      getDocs(query(collection(db, 'notices'), where('active', '==', true), limit(25))),
      getDoc(doc(db, 'settings', 'public')),
    ]);

    if (catRes.status === 'fulfilled' && !catRes.value.empty) {
      const remoteCats: CategoryRecord[] = [];
      catRes.value.forEach((d) => {
        const data = d.data() as CategoryRecord;
        remoteCats.push({ ...data, id: data.id || d.id });
      });
      remoteCats.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      setCategories(remoteCats);
    } else if (catRes.status === 'rejected') {
      console.warn('Using bundled categories fallback:', catRes.reason);
    }

    if (formRes.status === 'fulfilled' && !formRes.value.empty) {
      const remoteForms: FormConfigRecord[] = [];
      formRes.value.forEach((d) => {
        const data = d.data() as FormConfigRecord;
        remoteForms.push({ ...data, id: data.id || d.id });
      });
      setForms(remoteForms);
    } else if (formRes.status === 'rejected') {
      console.warn('Using bundled forms fallback:', formRes.reason);
    }

    if (noticeRes.status === 'fulfilled' && !noticeRes.value.empty) {
      const remoteNotices: NoticeRecord[] = [];
      noticeRes.value.forEach((d) => {
        const data = d.data() as NoticeRecord;
        remoteNotices.push({ ...data, id: data.id || d.id });
      });
      remoteNotices.sort((a, b) => {
        const toMs = (v: NoticeRecord['publishedAt']) => {
          if (!v) return 0;
          if (typeof v === 'string') return Date.parse(v) || 0;
          return (v.seconds || 0) * 1000;
        };
        return toMs(b.publishedAt) - toMs(a.publishedAt);
      });
      setNotices(remoteNotices);
    } else if (noticeRes.status === 'rejected') {
      console.warn('Using bundled notices fallback:', noticeRes.reason);
    }

    if (pubSettingRes.status === 'fulfilled' && pubSettingRes.value.exists()) {
      setPublicSettings(pubSettingRes.value.data() as PublicSettingRecord);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const navigate = (next: PageRoute) => {
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeFormConfig =
    route.page === 'apply'
      ? forms.find((f) => f.id === route.formId) ||
        DEFAULT_FORMS.find((f) => f.id === route.formId) ||
        forms[0]
      : null;

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
        <Header
          lang={lang}
          theme={theme}
          route={route}
          categories={categories}
          onToggleLang={() => setLang((prev) => (prev === 'bn' ? 'en' : 'bn'))}
          onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
          onNavigate={navigate}
        />

        <main className="flex-1">
          {route.page === 'home' && (
            <HomePage
              lang={lang}
              categories={categories}
              forms={forms}
              notices={notices}
              onNavigate={navigate}
            />
          )}

          {route.page === 'forms' && (
            <FormsCatalogPage
              key={`forms-${route.categoryId || 'all'}-${route.search || ''}`}
              lang={lang}
              categories={categories}
              forms={forms}
              initialCategoryId={route.categoryId}
              initialSearch={route.search}
              onNavigate={navigate}
            />
          )}

          {route.page === 'category' && (
            <FormsCatalogPage
              key={`cat-${route.categoryId}`}
              lang={lang}
              categories={categories}
              forms={forms}
              initialCategoryId={route.categoryId}
              onNavigate={navigate}
            />
          )}

          {route.page === 'apply' && activeFormConfig && (
            <ApplicationFormPage
              key={activeFormConfig.id}
              lang={lang}
              formConfig={activeFormConfig}
              onNavigate={navigate}
            />
          )}

          {route.page === 'tracking' && (
            <TrackingPage lang={lang} initialId={route.initialId} />
          )}

          {route.page === 'about' && <AboutPage lang={lang} onNavigate={navigate} />}
          {route.page === 'contact' && (
            <ContactPage lang={lang} onNavigate={navigate} publicSettings={publicSettings} />
          )}
          {route.page === 'privacy' && <PrivacyPolicyPage lang={lang} />}
          {route.page === 'terms' && <TermsPage lang={lang} />}

          {route.page === 'admin' && (
            <AdminDashboard
              lang={lang}
              user={user}
              authReady={authReady}
              categories={categories}
              forms={forms}
              notices={notices}
              onCatalogUpdated={() => void loadCatalog()}
            />
          )}
        </main>

        <Footer lang={lang} categories={categories} onNavigate={navigate} />
      </div>
    </ErrorBoundary>
  );
}
