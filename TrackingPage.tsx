import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Clock, Loader2, Lock, Search } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import type { Language, TrackingRecord } from '../types';
import { COPY, STATUS_LABELS } from '../data/i18n';
import { db, formatTimestamp } from '../lib/firebase';

const PROGRESS_STEPS = ['pending', 'under_review', 'approved'] as const;

interface TrackingPageProps {
  lang: Language;
  initialId?: string;
}

export function TrackingPage({ lang, initialId = '' }: TrackingPageProps) {
  const [appId, setAppId] = useState(initialId);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [record, setRecord] = useState<TrackingRecord | null>(null);
  const t = COPY[lang];

  const performLookup = async (rawId: string) => {
    const cleaned = rawId.trim().toUpperCase();
    setError('');
    setRecord(null);

    if (!cleaned || !/^[A-Z0-9_-]{6,64}$/.test(cleaned)) {
      setError(
        lang === 'bn'
          ? 'সঠিক আবেদন আইডি লিখুন (যেমন: DAB-2026-AB12CD)।'
          : 'Please enter a valid Application ID (e.g., DAB-2026-AB12CD).'
      );
      return;
    }

    setLoading(true);
    try {
      const snap = await getDoc(doc(db, 'tracking', cleaned));
      if (!snap.exists()) {
        setError(t.tracking.notFound);
        return;
      }
      setRecord(snap.data() as TrackingRecord);
    } catch (err) {
      console.error('Tracking lookup failed:', err);
      setError(
        lang === 'bn'
          ? 'এই মুহূর্তে স্ট্যাটাস যাচাই করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
          : 'Unable to check status right now. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialId) {
      setAppId(initialId);
      void performLookup(initialId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialId]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void performLookup(appId);
  };

  const statusMeta = record ? STATUS_LABELS[record.status] : null;
  const activeStepIndex = record
    ? record.status === 'rejected'
      ? -1
      : record.status === 'received'
        ? 0
        : PROGRESS_STEPS.indexOf(record.status)
    : -1;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="space-y-2 text-center">
        <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">
          DREAM APPLY BD · {t.nav.tracking}
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white">
          {t.tracking.title}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
          {t.tracking.subtitle}
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-4"
      >
        <label
          htmlFor="track-id-input"
          className="block text-sm font-semibold text-slate-800 dark:text-slate-200"
        >
          {t.tracking.inputLabel}
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="track-id-input"
              type="text"
              value={appId}
              onChange={(e) => setAppId(e.target.value.toUpperCase())}
              placeholder={t.tracking.inputPlaceholder}
              className="w-full pl-10 pr-4 py-3 text-sm font-mono uppercase rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 rounded-lg transition-colors whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading ? t.tracking.checking : t.tracking.checkBtn}
          </button>
        </div>
        <p className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 pt-1">
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>{t.tracking.privacyNote}</span>
        </p>
      </form>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200 text-sm"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {record && statusMeta && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                {record.applicationId}
              </p>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-1">
                {lang === 'bn' ? record.formTitleBn : record.formTitleEn}
              </h2>
            </div>
            <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold ${statusMeta.tone}`}>
              {record.status === 'approved' ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : record.status === 'rejected' ? (
                <AlertCircle className="w-4 h-4" />
              ) : (
                <Clock className="w-4 h-4" />
              )}
              <span>{lang === 'bn' ? statusMeta.bn : statusMeta.en}</span>
            </div>
          </div>

          {/* 3-stage visual progress bar (or explicit rejected message) */}
          {record.status !== 'rejected' ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {PROGRESS_STEPS.map((step, idx) => {
                const reached = activeStepIndex >= idx;
                const meta = STATUS_LABELS[step];
                return (
                  <div
                    key={step}
                    className={`p-3 rounded-lg border text-xs ${
                      reached
                        ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-300 dark:border-blue-800 text-blue-900 dark:text-blue-200 font-semibold'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <p className="font-mono mb-1 tabular-nums">0{idx + 1}</p>
                    <p>{lang === 'bn' ? meta.bn : meta.en}</p>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-sm text-rose-800 dark:text-rose-200 space-y-1.5">
              <p className="font-semibold">
                {lang === 'bn'
                  ? 'এই আবেদনটি বাতিল করা হয়েছে।'
                  : 'This application has been rejected.'}
              </p>
              {record.decisionReason && (
                <p className="text-xs leading-relaxed whitespace-pre-wrap">
                  <span className="font-semibold">
                    {lang === 'bn' ? 'বাতিলের কারণ:' : 'Reason:'}
                  </span>{' '}
                  {record.decisionReason}
                </p>
              )}
            </div>
          )}

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
              <dt className="text-xs text-slate-500 dark:text-slate-400">
                {t.tracking.applicantMasked}
              </dt>
              <dd className="font-semibold text-slate-900 dark:text-white mt-1">
                {record.maskedName}
              </dd>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
              <dt className="text-xs text-slate-500 dark:text-slate-400">
                {t.tracking.submittedDate}
              </dt>
              <dd className="font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
                {formatTimestamp(record.submittedAt, lang)}
              </dd>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
              <dt className="text-xs text-slate-500 dark:text-slate-400">
                {t.tracking.lastUpdated}
              </dt>
              <dd className="font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
                {formatTimestamp(record.updatedAt, lang)}
              </dd>
            </div>
            {record.decidedAt && (
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                <dt className="text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'bn' ? 'সিদ্ধান্তের তারিখ ও সময়' : 'Decision Date & Time'}
                </dt>
                <dd className="font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
                  {formatTimestamp(record.decidedAt, lang)}
                </dd>
              </div>
            )}
            {(record.statusNoteBn || record.statusNoteEn) && (
              <div className="p-4 rounded-lg bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 sm:col-span-2">
                <dt className="text-xs font-semibold text-blue-800 dark:text-blue-300">
                  {t.tracking.adminRemark}
                </dt>
                <dd className="text-slate-800 dark:text-slate-200 mt-1 leading-relaxed">
                  {lang === 'bn'
                    ? record.statusNoteBn || record.statusNoteEn
                    : record.statusNoteEn || record.statusNoteBn}
                </dd>
              </div>
            )}
          </dl>
        </div>
      )}
    </div>
  );
}
