import { ArrowRight, CheckCircle2, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import type { Language, PageRoute, PublicSettingRecord } from '../types';

interface StaticProps {
  lang: Language;
  onNavigate: (route: PageRoute) => void;
  publicSettings?: PublicSettingRecord | null;
}

export function AboutPage({ lang, onNavigate }: StaticProps) {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="space-y-3">
        <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">
          DREAM APPLY BD · All Forms in One Place
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white">
          {lang === 'bn' ? 'আমাদের সম্পর্কে' : 'About DREAM APPLY BD'}
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed">
          {lang === 'bn'
            ? 'DREAM APPLY BD হলো বাংলাদেশের শিক্ষার্থীদের, খেলোয়াড়দের, চাকরিপ্রত্যাশীদের এবং সাধারণ মানুষের জন্য নির্মিত একটি সমন্বিত অনলাইন আবেদন পোর্টাল। শিক্ষা ভর্তি, খেলাধুলা ও টুর্নামেন্ট, সোশ্যাল মিডিয়া মডারেশন, চাকরি, ইভেন্ট ও সহায়তা সংক্রান্ত সকল ফর্ম এখানে নিরাপদভাবে জমা দেওয়া যায়।'
            : 'DREAM APPLY BD is a unified online application portal built for students, athletes, job seekers, and communities across Bangladesh. Submit education, sports, social media, job, event, and assistance applications securely in one place.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-2">
          <CheckCircle2 className="w-6 h-6 text-blue-700 dark:text-blue-400" />
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'সহজ ও দ্রুত আবেদন' : 'Simple Submissions'}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {lang === 'bn'
              ? 'বাংলা ও ইংরেজি উভয় ভাষায় মোবাইল, ট্যাবলেট ও ডেস্কটপ থেকে নির্বিঘ্নে আবেদন করুন।'
              : 'Mobile, tablet, and desktop responsive forms available in Bengali and English.'}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-2">
          <ShieldCheck className="w-6 h-6 text-blue-700 dark:text-blue-400" />
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'তথ্য সুরক্ষা' : 'Private Data Security'}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {lang === 'bn'
              ? 'আবেদনকারীর ব্যক্তিগত তথ্য শুধুমাত্র অনুমোদিত অ্যাডমিনরাই দেখতে পারেন।'
              : 'Applicant details are strictly restricted to authorized administrators.'}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-2">
          <Mail className="w-6 h-6 text-blue-700 dark:text-blue-400" />
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'ইউনিক আইডি ট্র্যাকিং' : 'Unique ID Tracking'}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {lang === 'bn'
              ? 'প্রতিটি আবেদনের পর একটি ইউনিক আইডি তৈরি হয় যা দিয়ে স্ট্যাটাস যাচাই করা যায়।'
              : 'Every application receives a unique ID for privacy-safe status verification.'}
          </p>
        </div>
      </div>

      <div>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'forms' })}
          className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
        >
          {lang === 'bn' ? 'সকল ফর্ম দেখুন' : 'Explore All Forms'}
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export function ContactPage({ lang, onNavigate, publicSettings }: StaticProps) {
  const supportPhone = publicSettings?.supportPhone?.trim();
  const officeAddress =
    lang === 'bn'
      ? publicSettings?.officeAddressBn?.trim()
      : publicSettings?.officeAddressEn?.trim();

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">
          {publicSettings?.siteName || 'DREAM APPLY BD'}
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white">
          {lang === 'bn' ? 'যোগাযোগ করুন' : 'Contact Us'}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
          {lang === 'bn'
            ? 'আবেদন সংক্রান্ত যেকোনো প্রশ্ন, পরামর্শ বা সহায়তার জন্য আমাদের সাথে সরাসরি যোগাযোগ করুন।'
            : 'Reach out anytime for questions, technical support, or feedback about your applications.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-start gap-3">
            <Mail className="w-5 h-5 text-blue-700 dark:text-blue-400 mt-0.5 shrink-0" />
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'অ্যাডমিন ইমেইল' : 'Official Email'}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                hshasan24356@gmail.com
              </p>
            </div>
          </div>
          {supportPhone && (
            <div className="flex items-start gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Phone className="w-5 h-5 text-blue-700 dark:text-blue-400 mt-0.5 shrink-0" />
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  {lang === 'bn' ? 'সহায়তা নম্বর' : 'Support Phone'}
                </h2>
                <p className="text-sm font-mono text-slate-600 dark:text-slate-400 mt-1">
                  {supportPhone}
                </p>
              </div>
            </div>
          )}
          <div className="flex items-start gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <MapPin className="w-5 h-5 text-blue-700 dark:text-blue-400 mt-0.5 shrink-0" />
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'সেবার আওতা' : 'Service Coverage'}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                {officeAddress ||
                  (lang === 'bn'
                    ? 'সমগ্র বাংলাদেশ (৮টি বিভাগ, ৬৪টি জেলা)'
                    : 'All across Bangladesh (8 divisions, 64 districts)')}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 rounded-xl p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-2">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'অনলাইন যোগাযোগ ফর্ম' : 'Send a Direct Message'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {lang === 'bn'
                ? 'সরাসরি আমাদের যোগাযোগ ফর্ম পূরণ করে বার্তা পাঠান এবং একটি ট্র্যাকিং আইডি পান।'
                : 'Submit our online Contact Form to receive a unique tracking ID for your inquiry.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'apply', formId: 'contact-form' })}
            className="w-full py-3 px-4 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {lang === 'bn' ? 'যোগাযোগ ফর্ম খুলুন' : 'Open Contact Form'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function PrivacyPolicyPage({ lang }: { lang: Language }) {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
        {lang === 'bn' ? 'গোপনীয়তা নীতি' : 'Privacy Policy'}
      </h1>
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        <section className="space-y-2">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? '১. সংগৃহীত তথ্য' : '1. Information We Collect'}
          </h2>
          <p>
            {lang === 'bn'
              ? 'DREAM APPLY BD শুধুমাত্র আপনার নির্বাচিত আবেদন ফর্ম প্রক্রিয়াকরণের জন্য প্রয়োজনীয় তথ্য (নাম, পিতা-মাতার নাম, মোবাইল নম্বর, ইমেইল, ঠিকানা ও আবেদনের বিবরণ) সংগ্রহ করে।'
              : 'DREAM APPLY BD collects only the information required to process your chosen application form, including your name, contact details, address, and application details.'}
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? '২. তথ্যের নিরাপত্তা ও ব্যবহার' : '2. Security & Restricted Access'}
          </h2>
          <p>
            {lang === 'bn'
              ? 'আপনার সকল ব্যক্তিগত তথ্য নিরাপদ Firebase Cloud Firestore-এ সংরক্ষিত থাকে। শুধুমাত্র অনুমোদিত প্রশাসকরা যাচাইয়ের জন্য এগুলো দেখতে পারবেন। ট্র্যাকিং পেজে কোনো ব্যক্তিগত তথ্য প্রদর্শিত হয় না।'
              : 'Personal application records are stored inside Firebase Cloud Firestore protected by strict security rules. Only verified administrators can view full details. Public tracking displays zero personal information.'}
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? '৩. ইমেইল যোগাযোগ' : '3. Email Processing'}
          </h2>
          <p>
            {lang === 'bn'
              ? 'জমাকৃত আবেদন নিরাপদ সার্ভার-সাইড ইমেইল সেবার মাধ্যমে নির্ধারিত অ্যাডমিন ইমেইলে পাঠানো হয়। কোনো এপিআই কী বা গোপন তথ্য ব্রাউজারে প্রকাশ করা হয় না।'
              : 'Submitted applications are forwarded via a secure server-side email service to the authorized administrator. No API keys or credentials are ever exposed to the browser.'}
          </p>
        </section>
      </div>
    </div>
  );
}

export function TermsPage({ lang }: { lang: Language }) {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
        {lang === 'bn' ? 'শর্তাবলি' : 'Terms & Conditions'}
      </h1>
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        <section className="space-y-2">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? '১. সঠিক তথ্য প্রদান' : '1. Accuracy of Information'}
          </h2>
          <p>
            {lang === 'bn'
              ? 'আবেদনকারীকে ফর্মে সঠিক, নির্ভুল ও হালনাগাদ তথ্য প্রদান করতে হবে। মিথ্যা বা বিভ্রান্তিকর তথ্য প্রদান করলে আবেদন বাতিল করা হতে পারে।'
              : 'Applicants must provide accurate, truthful, and up-to-date information. Submitting false or misleading details may lead to rejection.'}
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? '২. গোপনীয়তা ও নিরাপত্তা' : '2. Privacy & Misuse Prevention'}
          </h2>
          <p>
            {lang === 'bn'
              ? 'স্প্যাম, ভুয়া আবেদন বা অন্য কারও তথ্য ব্যবহার করে আবেদন করা সম্পূর্ণ নিষিদ্ধ। প্রতিটি আবেদনের সাথে একটি ইউনিক ট্র্যাকিং আইডি তৈরি হয়।'
              : 'Spam, duplicate flooding, or submitting information on behalf of others without consent is prohibited. Each valid submission receives a unique tracking ID.'}
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? '৩. অনুমোদন প্রক্রিয়া' : '3. Review & Approval'}
          </h2>
          <p>
            {lang === 'bn'
              ? 'আবেদন জমা দেওয়া মানেই চূড়ান্ত অনুমোদন নয়। কর্তৃপক্ষ যাচাই-বাছাই শেষে আবেদনের স্ট্যাটাস (Pending, Under Review, Approved বা Rejected) হালনাগাদ করবে।'
              : 'Submitting an application does not guarantee approval. Administrators review each entry and update tracking status accordingly.'}
          </p>
        </section>
      </div>
    </div>
  );
}
