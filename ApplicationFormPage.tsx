import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  MailCheck,
  MailWarning,
  ShieldCheck,
} from 'lucide-react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import type { FormConfigRecord, Language, PageRoute } from '../types';
import { COPY } from '../data/i18n';
import { BD_DIVISIONS } from '../data/bdLocations';
import { db, generateApplicationId, maskApplicantName } from '../lib/firebase';

const DUPLICATE_COOLDOWN_MS = 10 * 60 * 1000;

interface SubmissionResult {
  applicationId: string;
  adminEmailSent: boolean;
  applicantEmailSent: boolean;
  emailConfigured: boolean;
  emailError?: string;
  applicantEmailProvided: boolean;
}

interface ApplicationFormPageProps {
  lang: Language;
  formConfig: FormConfigRecord;
  onNavigate: (route: PageRoute) => void;
}

function createMathChallenge() {
  const a = Math.floor(Math.random() * 8) + 2;
  const b = Math.floor(Math.random() * 7) + 1;
  return { a, b, answer: a + b };
}

export function ApplicationFormPage({ lang, formConfig, onNavigate }: ApplicationFormPageProps) {
  const t = COPY[lang];

  const [fullName, setFullName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [motherName, setMotherName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState('');
  const [division, setDivision] = useState('');
  const [district, setDistrict] = useState('');
  const [address, setAddress] = useState('');
  const [details, setDetails] = useState('');
  const [customData, setCustomData] = useState<Record<string, string>>({});
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  // Anti-spam controls
  const [honeypot, setHoneypot] = useState('');
  const [mathChallenge, setMathChallenge] = useState(createMathChallenge);
  const [mathInput, setMathInput] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [result, setResult] = useState<SubmissionResult | null>(null);
  const [copied, setCopied] = useState(false);

  const enabled = useMemo(() => new Set(formConfig.enabledFields), [formConfig.enabledFields]);
  const required = useMemo(() => new Set(formConfig.requiredFields), [formConfig.requiredFields]);

  const districtsForDivision = useMemo(() => {
    const found = BD_DIVISIONS.find((d) => d.en === division);
    return found ? found.districts : [];
  }, [division]);

  const handleCopyId = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.applicationId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const validateForm = (): string | null => {
    if (honeypot.trim() !== '') {
      return lang === 'bn' ? 'অবৈধ অনুরোধ শনাক্ত হয়েছে।' : 'Invalid submission detected.';
    }
    if (fullName.trim().length < 2) {
      return lang === 'bn' ? 'অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন।' : 'Please enter your full name.';
    }
    if (required.has('fatherName') && fatherName.trim().length < 2) {
      return lang === 'bn' ? 'পিতার নাম আবশ্যক।' : "Father's name is required.";
    }
    if (required.has('motherName') && motherName.trim().length < 2) {
      return lang === 'bn' ? 'মাতার নাম আবশ্যক।' : "Mother's name is required.";
    }
    const cleanMobile = mobile.replace(/[\s-]/g, '');
    if (required.has('mobile') && !/^(?:\+?88)?01[3-9]\d{8}$/.test(cleanMobile)) {
      return lang === 'bn'
        ? 'সঠিক বাংলাদেশি মোবাইল নম্বর লিখুন (যেমন: 017XXXXXXXX)।'
        : 'Please enter a valid Bangladeshi mobile number (e.g., 017XXXXXXXX).';
    }
    if (required.has('email') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return lang === 'bn' ? 'সঠিক ইমেইল ঠিকানা লিখুন।' : 'Please enter a valid email address.';
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return lang === 'bn' ? 'ইমেইল ঠিকানাটি সঠিক নয়।' : 'Email address format is invalid.';
    }
    if (required.has('dob') && !dob) {
      return lang === 'bn' ? 'জন্ম তারিখ নির্বাচন করুন।' : 'Date of birth is required.';
    }
    if (required.has('gender') && !gender) {
      return lang === 'bn' ? 'লিঙ্গ নির্বাচন করুন।' : 'Please select gender.';
    }
    if (required.has('division') && !division) {
      return lang === 'bn' ? 'বিভাগ নির্বাচন করুন।' : 'Please select a division.';
    }
    if (required.has('district') && !district) {
      return lang === 'bn' ? 'জেলা নির্বাচন করুন।' : 'Please select a district.';
    }
    if (required.has('address') && address.trim().length < 4) {
      return lang === 'bn' ? 'অনুগ্রহ করে পূর্ণ ঠিকানা লিখুন।' : 'Please enter your full address.';
    }
    if (required.has('details') && details.trim().length < 5) {
      return lang === 'bn'
        ? 'আবেদনের বিস্তারিত বিবরণ লিখুন।'
        : 'Please provide application details.';
    }
    for (const cf of formConfig.customFields) {
      if (cf.required && !(customData[cf.key] || '').trim()) {
        return lang === 'bn'
          ? `"${cf.labelBn}" ঘরটি পূরণ করা আবশ্যক।`
          : `"${cf.labelEn}" is required.`;
      }
    }
    if (!acceptedTerms) {
      return lang === 'bn'
        ? 'আবেদন জমা দেওয়ার আগে শর্তাবলিতে সম্মতি দিন।'
        : 'Please accept the terms and conditions before submitting.';
    }
    if (Number(mathInput.trim()) !== mathChallenge.answer) {
      return lang === 'bn'
        ? 'স্প্যাম সুরক্ষা যাচাইয়ের উত্তরটি সঠিক নয়।'
        : 'Spam protection verification answer is incorrect.';
    }

    // Duplicate submission check (recent same form + mobile)
    try {
      const dupKey = `dab_sub_${formConfig.id}_${cleanMobile}`;
      const prevTime = Number(localStorage.getItem(dupKey) || '0');
      if (prevTime && Date.now() - prevTime < DUPLICATE_COOLDOWN_MS) {
        return lang === 'bn'
          ? 'এই নম্বর দিয়ে একই ফর্মটি সম্প্রতি জমা দেওয়া হয়েছে। অনুগ্রহ করে কিছুক্ষণ পরে আবার চেষ্টা করুন।'
          : 'A matching application from this mobile number was just submitted. Please wait before submitting again.';
      }
    } catch {
      // Ignore storage availability errors
    }

    return null;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const validationError = validateForm();
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setSubmitting(true);
    const applicationId = generateApplicationId();
    const cleanMobile = mobile.replace(/[\s-]/g, '');

    try {
      setStatusMessage(t.form.submitting);

      // Prepare clean Firestore payloads matching firestore.rules strictly
      const cleanCustomData: Record<string, string> = {};
      for (const [k, v] of Object.entries(customData)) {
        const trimmed = v.trim();
        if (trimmed) {
          cleanCustomData[k.slice(0, 64)] = trimmed.slice(0, 500);
        }
      }

      const batch = writeBatch(db);
      const appRef = doc(db, 'applications', applicationId);
      const trackRef = doc(db, 'tracking', applicationId);
      const notifRef = doc(db, 'notifications', applicationId);

      const safeTitleBn = (formConfig.titleBn || formConfig.id).slice(0, 160);
      const safeTitleEn = (formConfig.titleEn || formConfig.id).slice(0, 160);

      const appPayload: Record<string, unknown> = {
        applicationId,
        formId: formConfig.id,
        formTitleBn: safeTitleBn,
        formTitleEn: safeTitleEn,
        categoryId: formConfig.categoryId,
        fullName: fullName.trim().slice(0, 150),
        fatherName: fatherName.trim().slice(0, 150),
        motherName: motherName.trim().slice(0, 150),
        mobile: cleanMobile.slice(0, 20),
        email: email.trim().slice(0, 160),
        dob: dob.slice(0, 30),
        gender: gender.slice(0, 30),
        address: address.trim().slice(0, 400),
        division: division.slice(0, 80),
        district: district.slice(0, 80),
        details: details.trim().slice(0, 2000),
        customData: cleanCustomData,
        acceptedTerms: true,
        status: 'pending',
        emailStatus: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const trackingPayload = {
        applicationId,
        formId: formConfig.id,
        formTitleBn: safeTitleBn,
        formTitleEn: safeTitleEn,
        categoryId: formConfig.categoryId,
        maskedName: maskApplicantName(fullName).slice(0, 60),
        status: 'pending',
        submittedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const notificationPayload = {
        id: applicationId,
        applicationId,
        type: 'submission',
        messageBn: `নতুন আবেদন জমা হয়েছে: ${formConfig.titleBn} (${applicationId})`.slice(0, 400),
        messageEn: `New application submitted: ${formConfig.titleEn} (${applicationId})`.slice(0, 400),
        read: false,
        createdAt: serverTimestamp(),
      };

      batch.set(appRef, appPayload);
      batch.set(trackRef, trackingPayload);
      batch.set(notifRef, notificationPayload);
      await batch.commit();

      try {
        localStorage.setItem(`dab_sub_${formConfig.id}_${cleanMobile}`, String(Date.now()));
      } catch {
        // Ignore storage errors
      }

      // Send email through secure server-side Resend proxy
      let emailConfigured = false;
      let adminEmailSent = false;
      let applicantEmailSent = false;
      let emailError: string | undefined;

      try {
        const res = await fetch('/api/applications/notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            applicationId,
            formId: formConfig.id,
            formTitleBn: formConfig.titleBn,
            formTitleEn: formConfig.titleEn,
            categoryId: formConfig.categoryId,
            submittedAt: new Date().toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' }),
            fullName: fullName.trim(),
            fatherName: fatherName.trim(),
            motherName: motherName.trim(),
            mobile: cleanMobile,
            email: email.trim(),
            dob,
            gender,
            address: address.trim(),
            division,
            district,
            details: details.trim(),
            customData: cleanCustomData,
            sendApplicantConfirmation: true,
          }),
        });
        const data = await res.json();
        emailConfigured = Boolean(data.configured);
        adminEmailSent = Boolean(data.adminEmailSent);
        applicantEmailSent = Boolean(data.applicantEmailSent);
        if (data.error) emailError = String(data.error);
      } catch {
        emailError =
          lang === 'bn'
            ? 'ইমেইল সার্ভারে সংযোগ করা যায়নি। আপনার আবেদন ডাটাবেসে নিরাপদে সংরক্ষিত আছে।'
            : 'Could not reach the email delivery server. Your application is safely saved in the database.';
      }

      setResult({
        applicationId,
        adminEmailSent,
        applicantEmailSent,
        emailConfigured,
        emailError,
        applicantEmailProvided: Boolean(email.trim()),
      });
    } catch (err) {
      console.error('Application submission error:', err);
      const errCode = (err as { code?: string })?.code || '';
      const rawMsg = err instanceof Error ? err.message : String(err);
      const isPermissionDenied =
        errCode === 'permission-denied' ||
        rawMsg.toLowerCase().includes('missing or insufficient permissions');
      if (isPermissionDenied) {
        setErrorMessage(
          lang === 'bn'
            ? 'আবেদন জমা দেওয়া যায়নি (permission-denied): Firebase Firestore Security Rules-এ applications, tracking এবং notifications কালেকশনে create অনুমতি এখনো চালু করা হয়নি।'
            : 'Submission blocked (permission-denied): Please publish Firestore Security Rules allowing create on applications, tracking, and notifications in Firebase Console.'
        );
      } else {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : lang === 'bn'
              ? 'আবেদন জমা দিতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
              : 'Failed to submit application. Please try again.'
        );
      }
      setMathChallenge(createMathChallenge());
      setMathInput('');
    } finally {
      setSubmitting(false);
      setStatusMessage('');
    }
  };

  if (result) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-14">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 sm:p-10 space-y-6">
          <div className="w-14 h-14 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              {t.form.successTitle}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {lang === 'bn' ? formConfig.titleBn : formConfig.titleEn}
            </p>
          </div>

          <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 rounded-xl p-5 space-y-3">
            <p className="text-xs font-semibold text-blue-800 dark:text-blue-300">
              {t.form.appIdLabel}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-2xl font-bold font-mono tracking-wider text-blue-900 dark:text-white">
                {result.applicationId}
              </span>
              <button
                type="button"
                onClick={handleCopyId}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-blue-800 dark:text-blue-200 bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 rounded-lg hover:bg-blue-100/50 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? t.form.copied : t.form.copyId}
              </button>
            </div>
          </div>

          {/* Honest Email Delivery Status */}
          <div
            className={`rounded-xl border p-4 space-y-2 text-sm ${
              result.adminEmailSent
                ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200'
                : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {result.adminEmailSent ? (
                <MailCheck className="w-5 h-5 shrink-0 mt-0.5" />
              ) : (
                <MailWarning className="w-5 h-5 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <p className="font-semibold">
                  {result.adminEmailSent
                    ? lang === 'bn'
                      ? 'প্রশাসকের ইমেইলে আবেদন পাঠানো হয়েছে।'
                      : 'Application email delivered to administrator.'
                    : lang === 'bn'
                      ? 'ইমেইল পাঠানো যায়নি (ডাটাবেসে আবেদন সংরক্ষিত আছে)।'
                      : 'Email notification was not sent (your application is saved in the database).'}
                </p>
                {result.applicantEmailProvided && (
                  <p className="text-xs opacity-90">
                    {result.applicantEmailSent
                      ? lang === 'bn'
                        ? 'আপনার ইমেইলেও একটি নিশ্চিতকরণ বার্তা পাঠানো হয়েছে।'
                        : 'A confirmation email was also sent to your email address.'
                      : lang === 'bn'
                        ? 'আপনার ইমেইলে নিশ্চিতকরণ বার্তা পাঠানো যায়নি।'
                        : 'Applicant confirmation email could not be delivered.'}
                  </p>
                )}
                {!result.adminEmailSent && result.emailError && (
                  <p className="text-xs opacity-90">{result.emailError}</p>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'tracking', initialId: result.applicationId })}
              className="flex-1 py-3 px-5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
            >
              {t.form.trackThis}
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'forms' })}
              className="flex-1 py-3 px-5 text-sm font-semibold text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              {t.form.submitAnother}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <button
        type="button"
        onClick={() => onNavigate({ page: 'forms', categoryId: formConfig.categoryId })}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        {t.form.backToForms}
      </button>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="bg-blue-700 dark:bg-blue-900 text-white px-6 sm:px-8 py-7 space-y-2">
          <p className="text-xs font-medium text-blue-100">
            DREAM APPLY BD · {lang === 'bn' ? formConfig.feeTextBn : formConfig.feeTextEn} ·{' '}
            {lang === 'bn' ? 'শেষ তারিখ:' : 'Deadline:'} {formConfig.deadline}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold">
            {lang === 'bn' ? formConfig.titleBn : formConfig.titleEn}
          </h1>
          <p className="text-sm text-blue-100 leading-relaxed">
            {lang === 'bn' ? formConfig.descriptionBn : formConfig.descriptionEn}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6" noValidate>
          {/* Honeypot field — hidden from humans */}
          <div className="sr-only" aria-hidden="true">
            <label htmlFor="website_hp">Website</label>
            <input
              id="website_hp"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200 text-sm"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {enabled.has('fullName') && (
              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  {t.form.fullName} <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  maxLength={150}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            )}

            {enabled.has('fatherName') && (
              <div>
                <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  {t.form.fatherName}{' '}
                  {required.has('fatherName') && <span className="text-rose-600">*</span>}
                </label>
                <input
                  type="text"
                  value={fatherName}
                  onChange={(e) => setFatherName(e.target.value)}
                  maxLength={150}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            )}

            {enabled.has('motherName') && (
              <div>
                <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  {t.form.motherName}{' '}
                  {required.has('motherName') && <span className="text-rose-600">*</span>}
                </label>
                <input
                  type="text"
                  value={motherName}
                  onChange={(e) => setMotherName(e.target.value)}
                  maxLength={150}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            )}

            {enabled.has('mobile') && (
              <div>
                <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  {t.form.mobile}{' '}
                  {required.has('mobile') && <span className="text-rose-600">*</span>}
                </label>
                <input
                  type="tel"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="017XXXXXXXX"
                  maxLength={20}
                  className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            )}

            {enabled.has('email') && (
              <div>
                <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  {t.form.email}{' '}
                  {required.has('email') && <span className="text-rose-600">*</span>}
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  maxLength={160}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            )}

            {enabled.has('dob') && (
              <div>
                <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  {t.form.dob} {required.has('dob') && <span className="text-rose-600">*</span>}
                </label>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            )}

            {enabled.has('gender') && (
              <div>
                <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  {t.form.gender}{' '}
                  {required.has('gender') && <span className="text-rose-600">*</span>}
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="">{t.form.selectOption}</option>
                  <option value="Male">{t.form.genderOptions.male}</option>
                  <option value="Female">{t.form.genderOptions.female}</option>
                  <option value="Other">{t.form.genderOptions.other}</option>
                </select>
              </div>
            )}

            {enabled.has('division') && (
              <div>
                <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  {t.form.division}{' '}
                  {required.has('division') && <span className="text-rose-600">*</span>}
                </label>
                <select
                  value={division}
                  onChange={(e) => {
                    setDivision(e.target.value);
                    setDistrict('');
                  }}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="">{t.form.selectOption}</option>
                  {BD_DIVISIONS.map((div) => (
                    <option key={div.en} value={div.en}>
                      {lang === 'bn' ? `${div.bn} (${div.en})` : div.en}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {enabled.has('district') && (
              <div>
                <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  {t.form.district}{' '}
                  {required.has('district') && <span className="text-rose-600">*</span>}
                </label>
                <select
                  value={district}
                  disabled={!division}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="">{t.form.selectOption}</option>
                  {districtsForDivision.map((dist) => (
                    <option key={dist.en} value={dist.en}>
                      {lang === 'bn' ? `${dist.bn} (${dist.en})` : dist.en}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {enabled.has('address') && (
              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  {t.form.address}{' '}
                  {required.has('address') && <span className="text-rose-600">*</span>}
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  maxLength={400}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            )}

            {/* Category-Specific Custom Fields */}
            {formConfig.customFields.map((cf) => (
              <div key={cf.key} className={cf.type === 'textarea' ? 'sm:col-span-2' : ''}>
                <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  {lang === 'bn' ? cf.labelBn : cf.labelEn}{' '}
                  {cf.required && <span className="text-rose-600">*</span>}
                </label>
                {cf.type === 'select' && cf.options ? (
                  <select
                    value={customData[cf.key] || ''}
                    onChange={(e) =>
                      setCustomData((prev) => ({ ...prev, [cf.key]: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="">{t.form.selectOption}</option>
                    {cf.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : cf.type === 'textarea' ? (
                  <textarea
                    rows={3}
                    value={customData[cf.key] || ''}
                    onChange={(e) =>
                      setCustomData((prev) => ({ ...prev, [cf.key]: e.target.value }))
                    }
                    maxLength={500}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                ) : (
                  <input
                    type={cf.type === 'number' ? 'number' : cf.type === 'url' ? 'url' : 'text'}
                    value={customData[cf.key] || ''}
                    onChange={(e) =>
                      setCustomData((prev) => ({ ...prev, [cf.key]: e.target.value }))
                    }
                    maxLength={500}
                    placeholder={lang === 'bn' ? cf.placeholderBn : cf.placeholderEn}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                )}
              </div>
            ))}

            {enabled.has('details') && (
              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  {t.form.details}{' '}
                  {required.has('details') && <span className="text-rose-600">*</span>}
                </label>
                <textarea
                  rows={4}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  maxLength={2000}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            )}
          </div>

          {/* Anti-Spam Check */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
              <ShieldCheck className="w-5 h-5 text-blue-700 dark:text-blue-400 shrink-0" />
              <span className="font-semibold">{t.form.spamLabel}:</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {mathChallenge.a} + {mathChallenge.b} = ?
              </span>
            </div>
            <input
              type="number"
              required
              value={mathInput}
              onChange={(e) => setMathInput(e.target.value)}
              placeholder={lang === 'bn' ? 'উত্তর লিখুন' : 'Answer'}
              className="w-full sm:w-32 px-3.5 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {/* Terms Checkbox */}
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-1 w-4 h-4 accent-blue-700 rounded cursor-pointer"
            />
            <span className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {t.form.termsLabel}
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 px-6 text-sm font-bold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{submitting ? statusMessage || t.form.submitting : t.form.submit}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
