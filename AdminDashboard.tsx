import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  Bell,
  Check,
  CheckCheck,
  CheckCircle2,
  Database,
  Download,
  FileText,
  FolderKanban,
  Loader2,
  Lock,
  LogOut,
  MailCheck,
  MailWarning,
  Megaphone,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import type {
  AdminSettingRecord,
  AdminUserRecord,
  ApplicationRecord,
  ApplicationStatus,
  CategoryRecord,
  FormConfigRecord,
  Language,
  NoticeRecord,
  NotificationLogRecord,
  PublicSettingRecord,
  StandardFieldKey,
  UserProfileRecord,
} from '../types';
import { OperationType } from '../types';
import {
  auth,
  db,
  formatTimestamp,
  googleProvider,
  handleFirestoreError,
} from '../lib/firebase';
import { STATUS_LABELS, STATUS_ORDER } from '../data/i18n';
import { DEFAULT_CATEGORIES, DEFAULT_FORMS, DEFAULT_NOTICES } from '../data/defaultCatalog';

type AdminTab =
  | 'applications'
  | 'forms'
  | 'categories'
  | 'notices'
  | 'notifications'
  | 'users'
  | 'settings';

type DiagResult = {
  collection: string;
  ok: boolean;
  countText: string;
};

const ALL_STANDARD_FIELDS: { key: StandardFieldKey; bn: string; en: string }[] = [
  { key: 'fullName', bn: 'পূর্ণ নাম', en: 'Full Name' },
  { key: 'fatherName', bn: 'পিতার নাম', en: "Father's Name" },
  { key: 'motherName', bn: 'মাতার নাম', en: "Mother's Name" },
  { key: 'mobile', bn: 'মোবাইল নম্বর', en: 'Mobile Number' },
  { key: 'email', bn: 'ইমেইল ঠিকানা', en: 'Email Address' },
  { key: 'dob', bn: 'জন্ম তারিখ', en: 'Date of Birth' },
  { key: 'gender', bn: 'লিঙ্গ', en: 'Gender' },
  { key: 'division', bn: 'বিভাগ', en: 'Division' },
  { key: 'district', bn: 'জেলা', en: 'District' },
  { key: 'address', bn: 'ঠিকানা', en: 'Address' },
  { key: 'details', bn: 'বিস্তারিত', en: 'Details' },
];

function csvCell(val: unknown): string {
  const s = String(val ?? '');
  // Neutralize spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

function slugifyId(input: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return cleaned || `item-${Date.now()}`;
}

interface AdminDashboardProps {
  lang: Language;
  user: User | null;
  authReady: boolean;
  categories: CategoryRecord[];
  forms: FormConfigRecord[];
  notices: NoticeRecord[];
  onCatalogUpdated: () => void;
}

export function AdminDashboard({
  lang,
  user,
  authReady,
  categories,
  forms,
  notices,
  onCatalogUpdated,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('applications');
  const [isAdminVerified, setIsAdminVerified] = useState(false);
  const [adminCheckError, setAdminCheckError] = useState('');
  const [checkingRole, setCheckingRole] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginInfo, setLoginInfo] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [verificationSentMsg, setVerificationSentMsg] = useState('');

  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [loadingApps, setLoadingApps] = useState(false);
  const [appSearch, setAppSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending_group' | ApplicationStatus>('all');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [selectedApp, setSelectedApp] = useState<ApplicationRecord | null>(null);
  const [remarkBn, setRemarkBn] = useState('');
  const [remarkEn, setRemarkEn] = useState('');
  const [approveTarget, setApproveTarget] = useState<ApplicationRecord | null>(null);
  const [rejectTarget, setRejectTarget] = useState<ApplicationRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectReasonError, setRejectReasonError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Admin-level full catalog lists (includes inactive items)
  const [adminCategories, setAdminCategories] = useState<CategoryRecord[]>(categories);
  const [adminForms, setAdminForms] = useState<FormConfigRecord[]>(forms);
  const [adminNotices, setAdminNotices] = useState<NoticeRecord[]>(notices);

  // Notifications, Users & Admins
  const [notifications, setNotifications] = useState<NotificationLogRecord[]>([]);
  const [loadingNotifs, setLoadingNotifs] = useState(false);
  const [usersList, setUsersList] = useState<UserProfileRecord[]>([]);
  const [adminsList, setAdminsList] = useState<AdminUserRecord[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<'admin' | 'super_admin'>('admin');

  // Settings (private + public)
  const [adminEmail, setAdminEmail] = useState('hshasan24356@gmail.com');
  const [sendConfirmation, setSendConfirmation] = useState(true);
  const [siteName, setSiteName] = useState('DREAM APPLY BD');
  const [taglineBn, setTaglineBn] = useState('সকল আবেদন ফর্ম এক ঠিকানায়');
  const [taglineEn, setTaglineEn] = useState('All Forms in One Place');
  const [supportPhone, setSupportPhone] = useState('');
  const [officeAddressBn, setOfficeAddressBn] = useState('');
  const [officeAddressEn, setOfficeAddressEn] = useState('');
  const [emailHealthConfigured, setEmailHealthConfigured] = useState<boolean | null>(null);
  const [diagResults, setDiagResults] = useState<DiagResult[] | null>(null);
  const [runningDiag, setRunningDiag] = useState(false);

  // Form editor state
  const [editingForm, setEditingForm] = useState<FormConfigRecord | null>(null);
  const [showFormEditor, setShowFormEditor] = useState(false);

  // Category editor state
  const [catDraft, setCatDraft] = useState<CategoryRecord | null>(null);

  // Notice editor state
  const [noticeDraft, setNoticeDraft] = useState<NoticeRecord | null>(null);

  const notify = (type: 'ok' | 'err', text: string) => {
    setFeedbackMsg({ type, text });
    setTimeout(() => setFeedbackMsg(null), 5000);
  };

  // Strictly verify admin access from Firestore admins/{user.uid}
  const verifyAdminDocument = useCallback(
    async (targetUser: User, isCancelled?: () => boolean) => {
      setCheckingRole(true);
      setAdminCheckError('');
      try {
        const snap = await getDoc(doc(db, 'admins', targetUser.uid));
        if (isCancelled?.()) return;

        if (!snap.exists()) {
          setIsAdminVerified(false);
          setAdminCheckError(
            lang === 'bn'
              ? `Firestore-এর admins/${targetUser.uid} ডকুমেন্টটি পাওয়া যায়নি। Firebase Auth UID (${targetUser.uid}) এবং admins collection-এর Document ID হুবহু এক হতে হবে।`
              : `No admin document found at admins/${targetUser.uid}. The Firestore document ID must match the Firebase Auth UID (${targetUser.uid}).`
          );
          return;
        }

        if (snap.id !== targetUser.uid) {
          setIsAdminVerified(false);
          setAdminCheckError(
            lang === 'bn'
              ? `UID অমিল: Auth UID (${targetUser.uid}) এবং Document ID (${snap.id}) মিলছে না।`
              : `UID mismatch: Auth UID (${targetUser.uid}) does not match Document ID (${snap.id}).`
          );
          return;
        }

        const data = snap.data() as Record<string, unknown>;
        const roleVal = data.role;
        const activeVal = data.isActive;

        if (roleVal !== 'admin') {
          setIsAdminVerified(false);
          setAdminCheckError(
            lang === 'bn'
              ? `admins/${targetUser.uid} ডকুমেন্টে role="${String(roleVal ?? '')}" পাওয়া গেছে। অ্যাডমিন প্রবেশের জন্য role অবশ্যই "admin" হতে হবে।`
              : `Document admins/${targetUser.uid} has role="${String(roleVal ?? '')}". Role must be "admin".`
          );
          return;
        }

        if (activeVal !== true) {
          setIsAdminVerified(false);
          setAdminCheckError(
            lang === 'bn'
              ? `admins/${targetUser.uid} ডকুমেন্টে isActive=${String(activeVal)} পাওয়া গেছে। অ্যাডমিন প্রবেশের জন্য isActive অবশ্যই true (boolean) হতে হবে।`
              : `Document admins/${targetUser.uid} has isActive=${String(activeVal)}. isActive must be boolean true.`
          );
          return;
        }

        setIsAdminVerified(true);
        setAdminCheckError('');
      } catch (err: unknown) {
        if (isCancelled?.()) return;
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        const msg = err instanceof Error ? err.message : String(err);
        setIsAdminVerified(false);
        setAdminCheckError(
          lang === 'bn'
            ? `Firestore admins/${targetUser.uid} যাচাই ব্যর্থ হয়েছে [${code || 'error'}]: ${msg}`
            : `Failed to verify Firestore admins/${targetUser.uid} [${code || 'error'}]: ${msg}`
        );
      } finally {
        if (!isCancelled?.()) setCheckingRole(false);
      }
    },
    [lang]
  );

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setIsAdminVerified(false);
      setAdminCheckError('');
      return;
    }
    let cancelled = false;
    void verifyAdminDocument(user, () => cancelled);
    return () => {
      cancelled = true;
    };
  }, [authReady, user, verifyAdminDocument]);

  const loadApplications = useCallback(async () => {
    if (!isAdminVerified) return;
    setLoadingApps(true);
    try {
      const q = query(
        collection(db, 'applications'),
        orderBy('createdAt', 'desc'),
        limit(200)
      );
      const snap = await getDocs(q);
      const list: ApplicationRecord[] = [];
      snap.forEach((d) => {
        const data = d.data() as ApplicationRecord;
        list.push({ ...data, applicationId: data.applicationId || d.id });
      });
      setApplications(list);
    } catch (err) {
      // Fallback if documents lack createdAt index or orderBy fails
      try {
        const snap = await getDocs(query(collection(db, 'applications'), limit(200)));
        const list: ApplicationRecord[] = [];
        snap.forEach((d) => {
          const data = d.data() as ApplicationRecord;
          list.push({ ...data, applicationId: data.applicationId || d.id });
        });
        list.sort((a, b) => {
          const toMs = (v: ApplicationRecord['createdAt']) => {
            if (!v) return 0;
            if (typeof v === 'string') return Date.parse(v) || 0;
            return (v.seconds || 0) * 1000;
          };
          return toMs(b.createdAt) - toMs(a.createdAt);
        });
        setApplications(list);
      } catch (innerErr) {
        const msg = innerErr instanceof Error ? innerErr.message : String(innerErr);
        console.warn('Could not load applications:', err, innerErr);
        setFeedbackMsg({
          type: 'err',
          text:
            lang === 'bn'
              ? `applications কালেকশন পড়া যায়নি: ${msg}`
              : `Could not read applications collection: ${msg}`,
        });
      }
    } finally {
      setLoadingApps(false);
    }
  }, [isAdminVerified, lang]);

  const loadAdminCatalog = useCallback(async () => {
    if (!isAdminVerified) return;
    const deniedCollections: string[] = [];

    const [catRes, formRes, noticeRes] = await Promise.allSettled([
      getDocs(query(collection(db, 'categories'), limit(100))),
      getDocs(query(collection(db, 'forms'), limit(200))),
      getDocs(query(collection(db, 'notices'), limit(100))),
    ]);

    if (catRes.status === 'fulfilled') {
      if (!catRes.value.empty) {
        const list: CategoryRecord[] = [];
        catRes.value.forEach((d) => {
          const data = d.data() as CategoryRecord;
          list.push({ ...data, id: data.id || d.id });
        });
        list.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        setAdminCategories(list);
      } else {
        setAdminCategories(categories);
      }
    } else {
      console.warn('Could not load admin categories:', catRes.reason);
      setAdminCategories(categories);
      deniedCollections.push('categories');
    }

    if (formRes.status === 'fulfilled') {
      if (!formRes.value.empty) {
        const list: FormConfigRecord[] = [];
        formRes.value.forEach((d) => {
          const data = d.data() as FormConfigRecord;
          list.push({ ...data, id: data.id || d.id });
        });
        setAdminForms(list);
      } else {
        setAdminForms(forms);
      }
    } else {
      console.warn('Could not load admin forms:', formRes.reason);
      setAdminForms(forms);
      deniedCollections.push('forms');
    }

    if (noticeRes.status === 'fulfilled') {
      if (!noticeRes.value.empty) {
        const list: NoticeRecord[] = [];
        noticeRes.value.forEach((d) => {
          const data = d.data() as NoticeRecord;
          list.push({ ...data, id: data.id || d.id });
        });
        list.sort((a, b) => {
          const toMs = (v: NoticeRecord['publishedAt']) => {
            if (!v) return 0;
            if (typeof v === 'string') return Date.parse(v) || 0;
            return (v.seconds || 0) * 1000;
          };
          return toMs(b.publishedAt) - toMs(a.publishedAt);
        });
        setAdminNotices(list);
      } else {
        setAdminNotices(notices);
      }
    } else {
      console.warn('Could not load admin notices:', noticeRes.reason);
      setAdminNotices(notices);
      deniedCollections.push('notices');
    }

    if (deniedCollections.length > 0) {
      setFeedbackMsg({
        type: 'err',
        text:
          lang === 'bn'
            ? `Firestore Rules অনুমতি না থাকায় এই কালেকশনগুলো পড়া যায়নি: ${deniedCollections.join(', ')}। ডিফল্ট ক্যাটালগ দেখানো হচ্ছে।`
            : `Missing Firestore read permission for: ${deniedCollections.join(', ')}. Showing bundled defaults for those items.`,
      });
    }
  }, [isAdminVerified, categories, forms, notices, lang]);

  const loadNotifications = useCallback(async () => {
    if (!isAdminVerified) return;
    setLoadingNotifs(true);
    try {
      const q = query(
        collection(db, 'notifications'),
        orderBy('createdAt', 'desc'),
        limit(100)
      );
      const snap = await getDocs(q);
      const list: NotificationLogRecord[] = [];
      snap.forEach((d) => {
        const data = d.data() as NotificationLogRecord;
        list.push({ ...data, id: data.id || d.id });
      });
      setNotifications(list);
    } catch (err) {
      try {
        const snap = await getDocs(query(collection(db, 'notifications'), limit(100)));
        const list: NotificationLogRecord[] = [];
        snap.forEach((d) => {
          const data = d.data() as NotificationLogRecord;
          list.push({ ...data, id: data.id || d.id });
        });
        setNotifications(list);
      } catch (innerErr) {
        console.warn('Could not load notifications:', err, innerErr);
      }
    } finally {
      setLoadingNotifs(false);
    }
  }, [isAdminVerified]);

  const loadUsersAndAdmins = useCallback(async () => {
    if (!isAdminVerified) return;
    setLoadingUsers(true);
    try {
      const [uRes, aRes] = await Promise.allSettled([
        getDocs(query(collection(db, 'users'), limit(150))),
        getDocs(query(collection(db, 'admins'), limit(100))),
      ]);
      if (uRes.status === 'fulfilled') {
        const uList: UserProfileRecord[] = [];
        uRes.value.forEach((d) => {
          const data = d.data() as UserProfileRecord;
          uList.push({ ...data, uid: data.uid || d.id });
        });
        setUsersList(uList);
      } else {
        console.warn('Could not load users:', uRes.reason);
      }
      if (aRes.status === 'fulfilled') {
        const aList: AdminUserRecord[] = [];
        aRes.value.forEach((d) => {
          const data = d.data() as AdminUserRecord;
          aList.push({ ...data, uid: data.uid || d.id });
        });
        setAdminsList(aList);
      } else {
        console.warn('Could not load admins:', aRes.reason);
      }
    } finally {
      setLoadingUsers(false);
    }
  }, [isAdminVerified]);

  const loadSettings = useCallback(async () => {
    if (!isAdminVerified) return;
    try {
      const [adminSnap, publicSnap] = await Promise.all([
        getDoc(doc(db, 'settings', 'admin')),
        getDoc(doc(db, 'settings', 'public')),
      ]);
      if (adminSnap.exists()) {
        const data = adminSnap.data() as AdminSettingRecord;
        if (data.adminEmail) setAdminEmail(data.adminEmail);
        if (typeof data.sendApplicantConfirmation === 'boolean') {
          setSendConfirmation(data.sendApplicantConfirmation);
        }
      }
      if (publicSnap.exists()) {
        const pub = publicSnap.data() as PublicSettingRecord;
        if (pub.siteName) setSiteName(pub.siteName);
        if (pub.taglineBn !== undefined) setTaglineBn(pub.taglineBn);
        if (pub.taglineEn !== undefined) setTaglineEn(pub.taglineEn);
        if (pub.supportPhone !== undefined) setSupportPhone(pub.supportPhone);
        if (pub.officeAddressBn !== undefined) setOfficeAddressBn(pub.officeAddressBn);
        if (pub.officeAddressEn !== undefined) setOfficeAddressEn(pub.officeAddressEn);
      }
    } catch (err) {
      console.error('Could not load settings:', err);
    }
    try {
      const res = await fetch('/api/health/email');
      const data = await res.json();
      setEmailHealthConfigured(Boolean(data.configured));
    } catch {
      setEmailHealthConfigured(false);
    }
  }, [isAdminVerified]);

  useEffect(() => {
    if (isAdminVerified) {
      void loadApplications();
      void loadAdminCatalog();
      void loadNotifications();
      void loadUsersAndAdmins();
      void loadSettings();
    }
  }, [
    isAdminVerified,
    loadApplications,
    loadAdminCatalog,
    loadNotifications,
    loadUsersAndAdmins,
    loadSettings,
  ]);

  const formatAuthError = (err: unknown): string => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    const rawMsg = err instanceof Error ? err.message : String(err);

    if (code === 'auth/invalid-credential') {
      return lang === 'bn'
        ? `Firebase লগইন তথ্য গ্রহণ করেনি (${code})। পাসওয়ার্ডটি সঠিক কি না যাচাই করুন, অথবা অ্যাকাউন্টটি Google দিয়ে তৈরি হয়ে থাকলে আগে নিচের "পাসওয়ার্ড রিসেট ইমেইল পাঠান" বাটন থেকে Email/Password পাসওয়ার্ড সেট করুন। মূল বার্তা: ${rawMsg}`
        : `Firebase rejected the credentials (${code}). Double-check the password, or if this account was created with Google, use "Send Password Reset Email" below to set a password. Raw message: ${rawMsg}`;
    }
    if (code === 'auth/wrong-password') {
      return lang === 'bn'
        ? `পাসওয়ার্ডটি সঠিক নয় (${code}): ${rawMsg}`
        : `Wrong password (${code}): ${rawMsg}`;
    }
    if (code === 'auth/user-not-found') {
      return lang === 'bn'
        ? `এই ইমেইলে কোনো Firebase Auth ইউজার পাওয়া যায়নি (${code}): ${rawMsg}`
        : `No Firebase Auth user found for this email (${code}): ${rawMsg}`;
    }
    if (code === 'auth/invalid-email') {
      return lang === 'bn'
        ? `ইমেইল ঠিকানাটি সঠিক ফরম্যাটে নেই (${code}): ${rawMsg}`
        : `Invalid email address format (${code}): ${rawMsg}`;
    }
    if (code === 'auth/user-disabled') {
      return lang === 'bn'
        ? `এই অ্যাকাউন্টটি Firebase Console-এ নিষ্ক্রিয় করা হয়েছে (${code}): ${rawMsg}`
        : `This user account has been disabled in Firebase Console (${code}): ${rawMsg}`;
    }
    if (code === 'auth/too-many-requests') {
      return lang === 'bn'
        ? `অনেকবার ভুল চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন (${code}): ${rawMsg}`
        : `Too many failed attempts. Please try again later (${code}): ${rawMsg}`;
    }
    if (code === 'auth/operation-not-allowed') {
      return lang === 'bn'
        ? `Firebase Console (dream-apply-bd)-এ Email/Password লগইন চালু নেই (${code}): ${rawMsg}`
        : `Email/Password sign-in is disabled in Firebase Console (${code}): ${rawMsg}`;
    }
    if (code === 'auth/unauthorized-domain') {
      return lang === 'bn'
        ? `এই ডোমেইনটি Firebase Console → Authentication → Settings → Authorized domains-এ যুক্ত নেই (${code}): ${rawMsg}`
        : `This domain is not in Firebase Console → Authentication → Settings → Authorized domains (${code}): ${rawMsg}`;
    }
    if (code === 'auth/invalid-api-key') {
      return lang === 'bn'
        ? `Firebase Web API Key সঠিক নয় (${code}): ${rawMsg}`
        : `Invalid Firebase Web API Key (${code}): ${rawMsg}`;
    }
    if (code === 'auth/network-request-failed') {
      return lang === 'bn'
        ? `নেটওয়ার্ক সংযোগ ব্যর্থ হয়েছে (${code}): ${rawMsg}`
        : `Network error connecting to Firebase (${code}): ${rawMsg}`;
    }
    return code ? `[${code}] ${rawMsg}` : rawMsg || 'Sign-in failed.';
  };

  const handleGoogleLogin = async () => {
    setLoginError('');
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setLoginError(formatAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailPasswordLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginInfo('');
    const emailTrimmed = loginEmail.trim();
    if (!emailTrimmed || !loginPassword) {
      setLoginError(
        lang === 'bn'
          ? 'অনুগ্রহ করে ইমেইল ও পাসওয়ার্ড লিখুন।'
          : 'Please enter both email and password.'
      );
      return;
    }
    setSigningIn(true);
    try {
      await signInWithEmailAndPassword(auth, emailTrimmed, loginPassword);
      setLoginPassword('');
    } catch (err: unknown) {
      setLoginError(formatAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handlePasswordReset = async () => {
    setLoginError('');
    setLoginInfo('');
    const emailTrimmed = loginEmail.trim();
    if (!emailTrimmed) {
      setLoginError(
        lang === 'bn'
          ? 'পাসওয়ার্ড রিসেট লিংক পাঠাতে আগে অ্যাডমিন ইমেইল লিখুন।'
          : 'Enter your admin email address first to receive a password reset link.'
      );
      return;
    }
    setSigningIn(true);
    try {
      await sendPasswordResetEmail(auth, emailTrimmed);
      setLoginInfo(
        lang === 'bn'
          ? `পাসওয়ার্ড রিসেট ইমেইল "${emailTrimmed}" ঠিকানায় পাঠানোর অনুরোধ সম্পন্ন হয়েছে। ইনবক্স/স্প্যাম চেক করুন।`
          : `Password reset email requested for "${emailTrimmed}". Check your inbox/spam folder.`
      );
    } catch (err: unknown) {
      setLoginError(formatAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleSendVerification = async () => {
    if (!user) return;
    setVerificationSentMsg('');
    try {
      await sendEmailVerification(user);
      setVerificationSentMsg(
        lang === 'bn'
          ? 'ভেরিফিকেশন ইমেইল পাঠানো হয়েছে। ইনবক্স যাচাই করে পুনরায় লগইন করুন।'
          : 'Verification email sent. Please verify your inbox and sign in again.'
      );
    } catch (err) {
      setVerificationSentMsg(
        err instanceof Error ? err.message : 'Could not send verification email.'
      );
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setApplications([]);
    setNotifications([]);
    setUsersList([]);
    setAdminsList([]);
    setSelectedApp(null);
    setIsAdminVerified(false);
  };

  const kpis = useMemo(() => {
    const total = applications.length;
    const pending = applications.filter(
      (a) => a.status === 'received' || a.status === 'pending' || a.status === 'under_review'
    ).length;
    const approved = applications.filter((a) => a.status === 'approved').length;
    const rejected = applications.filter((a) => a.status === 'rejected').length;
    return { total, pending, approved, rejected };
  }, [applications]);

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const filteredApps = useMemo(() => {
    const q = appSearch.trim().toLowerCase();
    return applications.filter((a) => {
      if (statusFilter === 'pending_group') {
        if (a.status !== 'pending' && a.status !== 'received' && a.status !== 'under_review') {
          return false;
        }
      } else if (statusFilter !== 'all' && a.status !== statusFilter) {
        return false;
      }
      if (catFilter !== 'all' && a.categoryId !== catFilter) return false;
      if (!q) return true;
      return (
        a.applicationId.toLowerCase().includes(q) ||
        a.fullName.toLowerCase().includes(q) ||
        a.mobile.toLowerCase().includes(q) ||
        (a.email || '').toLowerCase().includes(q) ||
        a.formTitleBn.toLowerCase().includes(q) ||
        a.formTitleEn.toLowerCase().includes(q)
      );
    });
  }, [applications, appSearch, statusFilter, catFilter]);

  const isFinalizedStatus = (status: ApplicationStatus) =>
    status === 'approved' || status === 'rejected';

  const isValidApplicantEmail = (email?: string) =>
    Boolean(email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()));

  const openAppDetails = (app: ApplicationRecord) => {
    setSelectedApp(app);
    setRemarkBn(app.adminNoteBn || '');
    setRemarkEn(app.adminNoteEn || '');
  };

  const openApproveModal = (app: ApplicationRecord) => {
    if (isFinalizedStatus(app.status) || actionBusy) return;
    setApproveTarget(app);
  };

  const openRejectModal = (app: ApplicationRecord) => {
    if (isFinalizedStatus(app.status) || actionBusy) return;
    setRejectTarget(app);
    setRejectReason('');
    setRejectReasonError('');
  };

  const finalizeApplicationDecision = async (
    app: ApplicationRecord,
    decision: 'approved' | 'rejected',
    reasonText = ''
  ) => {
    if (!user || isFinalizedStatus(app.status) || actionBusy) return;
    const cleanReason = reasonText.trim().slice(0, 500);
    if (decision === 'rejected' && !cleanReason) {
      setRejectReasonError(
        lang === 'bn'
          ? 'বাতিল করার আগে কারণ লেখা আবশ্যক।'
          : 'Please enter a rejection reason before rejecting.'
      );
      return;
    }

    setActionBusy(true);
    try {
      const noteBn =
        decision === 'rejected'
          ? cleanReason
          : (selectedApp?.applicationId === app.applicationId ? remarkBn.trim() : app.adminNoteBn || '').slice(0, 500);
      const noteEn =
        decision === 'rejected'
          ? cleanReason
          : (selectedApp?.applicationId === app.applicationId ? remarkEn.trim() : app.adminNoteEn || '').slice(0, 500);
      const decidedBy = (user.email || user.uid).slice(0, 160);
      const decidedAtIso = new Date().toISOString();

      const batch = writeBatch(db);
      const appRef = doc(db, 'applications', app.applicationId);
      const trackRef = doc(db, 'tracking', app.applicationId);
      batch.update(appRef, {
        status: decision,
        decidedAt: serverTimestamp(),
        decidedBy,
        decisionReason: decision === 'rejected' ? cleanReason : '',
        adminNoteBn: noteBn,
        adminNoteEn: noteEn,
        updatedAt: serverTimestamp(),
      });
      batch.update(trackRef, {
        status: decision,
        statusNoteBn: noteBn,
        statusNoteEn: noteEn,
        decidedAt: serverTimestamp(),
        decisionReason: decision === 'rejected' ? cleanReason : '',
        updatedAt: serverTimestamp(),
      });
      const notifId = `dec-${app.applicationId}-${Date.now()}`.slice(0, 80);
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        applicationId: app.applicationId,
        type: 'status_change',
        messageBn: `${app.applicationId} আবেদন ${decision === 'approved' ? 'অনুমোদিত' : 'বাতিল'} করা হয়েছে।`.slice(0, 400),
        messageEn: `${app.applicationId} application ${decision} by ${decidedBy}.`.slice(0, 400),
        read: false,
        createdAt: serverTimestamp(),
      });
      await batch.commit();

      const updated: ApplicationRecord = {
        ...app,
        status: decision,
        decidedAt: decidedAtIso,
        decidedBy,
        decisionReason: decision === 'rejected' ? cleanReason : '',
        adminNoteBn: noteBn,
        adminNoteEn: noteEn,
        updatedAt: decidedAtIso,
      };
      setApplications((prev) =>
        prev.map((item) => (item.applicationId === app.applicationId ? updated : item))
      );
      if (selectedApp?.applicationId === app.applicationId) {
        setSelectedApp(updated);
        setRemarkBn(noteBn);
        setRemarkEn(noteEn);
      }
      setApproveTarget(null);
      setRejectTarget(null);
      setRejectReason('');
      setRejectReasonError('');

      // Skip email completely when applicant has no valid email address
      const applicantEmail = app.email?.trim();
      if (!isValidApplicantEmail(applicantEmail)) {
        void loadNotifications();
        notify(
          'ok',
          lang === 'bn'
            ? `আবেদনটি ${decision === 'approved' ? 'অনুমোদিত' : 'বাতিল'} হয়েছে। আবেদনকারীর ইমেইল না থাকায় ইমেইল পাঠানো হয়নি।`
            : `Application ${decision}. No email was sent because the applicant did not provide an email address.`
        );
        return;
      }

      // Send secure Approval/Rejection notification email using Firebase ID token
      try {
        const sendDecisionEmail = async (forceRefresh: boolean) => {
          const idToken = await user.getIdToken(forceRefresh);
          return fetch('/api/applications/decision', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              applicationId: app.applicationId,
              formTitleBn: (app.formTitleBn || app.formId || 'Application').slice(0, 160),
              formTitleEn: (app.formTitleEn || app.formId || 'Application').slice(0, 160),
              fullName: (app.fullName || 'Applicant').trim().slice(0, 150),
              applicantEmail,
              decision,
              reason: decision === 'rejected' ? cleanReason : undefined,
              decidedAt: new Date().toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' }),
            }),
          });
        };

        let emailRes = await sendDecisionEmail(false);
        if (emailRes.status === 401) {
          emailRes = await sendDecisionEmail(true);
        }

        const contentType = emailRes.headers.get('content-type') || '';
        const emailData = contentType.includes('application/json')
          ? ((await emailRes.json()) as {
              configured?: boolean;
              sent?: boolean;
              skipped?: boolean;
              sandboxRestricted?: boolean;
              error?: string;
            })
          : {
              configured: false,
              sent: false,
              skipped: false,
              sandboxRestricted: false,
              error:
                lang === 'bn'
                  ? 'ইমেইল সার্ভার এন্ডপয়েন্ট (/api/applications/decision) পাওয়া যায়নি। Netlify Functions চালু রাখতে Git বা Netlify CLI দিয়ে ডিপ্লয় করুন।'
                  : 'Email API endpoint (/api/applications/decision) is not available on a static-only deploy. Deploy with Netlify Functions enabled.',
            };

        if (emailData.skipped) {
          void loadNotifications();
          notify(
            'ok',
            lang === 'bn'
              ? `আবেদনটি ${decision === 'approved' ? 'অনুমোদিত' : 'বাতিল'} হয়েছে। ইমেইল পাঠানো হয়নি।`
              : `Application ${decision}. Email skipped.`
          );
          return;
        }

        const nextEmailStatus = emailData.sent
          ? 'sent'
          : emailData.configured
            ? 'failed'
            : 'not_configured';
        const emailErrorText = String(emailData.error || '').slice(0, 400);

        const emailBatch = writeBatch(db);
        emailBatch.update(doc(db, 'applications', app.applicationId), {
          emailStatus: nextEmailStatus,
          emailError: emailErrorText,
          updatedAt: serverTimestamp(),
        });
        const emNotifId = `em-${app.applicationId}-${Date.now()}`.slice(0, 80);
        emailBatch.set(doc(db, 'notifications', emNotifId), {
          id: emNotifId,
          applicationId: app.applicationId,
          type: emailData.sent ? 'email_sent' : 'email_failed',
          messageBn: emailData.sent
            ? `${app.applicationId} আবেদনের ${decision === 'approved' ? 'অনুমোদন' : 'বাতিল'} ইমেইল আবেদনকারীকে পাঠানো হয়েছে।`.slice(0, 400)
            : `${app.applicationId} আবেদনের সিদ্ধান্ত ইমেইল পাঠানো যায়নি: ${emailErrorText || 'অজানা ত্রুটি'}`.slice(0, 400),
          messageEn: emailData.sent
            ? `${decision === 'approved' ? 'Approval' : 'Rejection'} email sent for ${app.applicationId}.`.slice(0, 400)
            : `Decision email failed for ${app.applicationId}: ${emailErrorText || 'Unknown error'}`.slice(0, 400),
          read: false,
          createdAt: serverTimestamp(),
        });
        await emailBatch.commit();

        const withEmail: ApplicationRecord = {
          ...updated,
          emailStatus: nextEmailStatus,
          emailError: emailErrorText,
        };
        setApplications((prev) =>
          prev.map((item) => (item.applicationId === app.applicationId ? withEmail : item))
        );
        if (selectedApp?.applicationId === app.applicationId) {
          setSelectedApp(withEmail);
        }
        void loadNotifications();

        if (emailData.sent) {
          notify(
            'ok',
            lang === 'bn'
              ? `আবেদনটি ${decision === 'approved' ? 'অনুমোদিত' : 'বাতিল'} হয়েছে এবং আবেদনকারীকে ইমেইল পাঠানো হয়েছে।`
              : `Application ${decision} and notification email sent to applicant.`
          );
        } else if (
          emailData.sandboxRestricted ||
          /only send testing emails|verify a domain|onboarding@resend\.dev/i.test(emailErrorText)
        ) {
          notify(
            'err',
            lang === 'bn'
              ? `আবেদনটি ${decision === 'approved' ? 'অনুমোদিত' : 'বাতিল'} হয়েছে। তবে Resend-এ নিজস্ব ডোমেইন ভেরিফাই করা না থাকায় আবেদনকারীর ইমেইলে বার্তা যায়নি (resend.com/domains-এ ডোমেইন ভেরিফাই করে RESEND_FROM_EMAIL সেট করুন)।`
              : `Application ${decision}, but Resend cannot send to other emails from onboarding@resend.dev. Verify a domain at resend.com/domains and set RESEND_FROM_EMAIL.`
          );
        } else {
          notify(
            'err',
            lang === 'bn'
              ? `আবেদনটি ${decision === 'approved' ? 'অনুমোদিত' : 'বাতিল'} হয়েছে, তবে ইমেইল পাঠানো যায়নি: ${emailErrorText || 'সার্ভার কনফিগারেশন পরীক্ষা করুন।'}`
              : `Application ${decision}, but email delivery failed: ${emailErrorText || 'Check server email config.'}`
          );
        }
      } catch (emailErr) {
        void loadNotifications();
        notify(
          'err',
          lang === 'bn'
            ? `আবেদনটি ${decision === 'approved' ? 'অনুমোদিত' : 'বাতিল'} হয়েছে, কিন্তু ইমেইল পাঠাতে সমস্যা হয়েছে।`
            : `Application ${decision}, but failed to reach the email service: ${emailErr instanceof Error ? emailErr.message : 'Network error'}`
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `applications/${app.applicationId}`);
    } finally {
      setActionBusy(false);
    }
  };

  const updateApplicationStatus = async (app: ApplicationRecord, newStatus: 'pending' | 'under_review') => {
    if (isFinalizedStatus(app.status) || actionBusy) return;
    setActionBusy(true);
    try {
      const batch = writeBatch(db);
      const appRef = doc(db, 'applications', app.applicationId);
      const trackRef = doc(db, 'tracking', app.applicationId);
      batch.update(appRef, {
        status: newStatus,
        adminNoteBn: remarkBn.trim().slice(0, 500),
        adminNoteEn: remarkEn.trim().slice(0, 500),
        updatedAt: serverTimestamp(),
      });
      batch.update(trackRef, {
        status: newStatus,
        statusNoteBn: remarkBn.trim().slice(0, 500),
        statusNoteEn: remarkEn.trim().slice(0, 500),
        updatedAt: serverTimestamp(),
      });
      const notifId = `st-${app.applicationId}-${Date.now()}`.slice(0, 80);
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        applicationId: app.applicationId,
        type: 'status_change',
        messageBn: `${app.applicationId} স্ট্যাটাস পরিবর্তন: ${STATUS_LABELS[newStatus].bn}`.slice(0, 400),
        messageEn: `${app.applicationId} status changed to ${STATUS_LABELS[newStatus].en}`.slice(0, 400),
        read: false,
        createdAt: serverTimestamp(),
      });
      await batch.commit();

      const updated: ApplicationRecord = {
        ...app,
        status: newStatus,
        adminNoteBn: remarkBn.trim(),
        adminNoteEn: remarkEn.trim(),
      };
      setApplications((prev) => prev.map((item) => (item.applicationId === app.applicationId ? updated : item)));
      setSelectedApp(updated);
      void loadNotifications();
      notify('ok', lang === 'bn' ? 'আবেদনের স্ট্যাটাস হালনাগাদ হয়েছে।' : 'Application status updated.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `applications/${app.applicationId}`);
    } finally {
      setActionBusy(false);
    }
  };

  const deleteApplication = async (app: ApplicationRecord) => {
    if (!window.confirm(lang === 'bn' ? `${app.applicationId} মুছে ফেলতে চান?` : `Delete ${app.applicationId}?`)) {
      return;
    }
    setActionBusy(true);
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'applications', app.applicationId));
      batch.delete(doc(db, 'tracking', app.applicationId));
      await batch.commit();
      setApplications((prev) => prev.filter((item) => item.applicationId !== app.applicationId));
      setSelectedApp(null);
      notify('ok', lang === 'bn' ? 'আবেদনটি মুছে ফেলা হয়েছে।' : 'Application deleted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `applications/${app.applicationId}`);
    } finally {
      setActionBusy(false);
    }
  };

  const retryEmailDispatch = async (app: ApplicationRecord) => {
    setActionBusy(true);
    try {
      const res = await fetch('/api/applications/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          applicationId: app.applicationId,
          formId: app.formId,
          formTitleBn: app.formTitleBn,
          formTitleEn: app.formTitleEn,
          categoryId: app.categoryId,
          fullName: app.fullName,
          fatherName: app.fatherName || '',
          motherName: app.motherName || '',
          mobile: app.mobile,
          email: app.email || '',
          dob: app.dob || '',
          gender: app.gender || '',
          address: app.address || '',
          division: app.division || '',
          district: app.district || '',
          details: app.details || '',
          customData: app.customData || {},
          sendApplicantConfirmation: sendConfirmation,
        }),
      });
      const data = await res.json();
      const newEmailStatus = data.adminEmailSent
        ? 'sent'
        : data.configured
          ? 'failed'
          : 'not_configured';

      const batch = writeBatch(db);
      batch.update(doc(db, 'applications', app.applicationId), {
        emailStatus: newEmailStatus,
        emailError: String(data.error || '').slice(0, 400),
        updatedAt: serverTimestamp(),
      });
      const notifId = `em-${app.applicationId}-${Date.now()}`.slice(0, 80);
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        applicationId: app.applicationId,
        type: data.adminEmailSent ? 'email_sent' : 'email_failed',
        messageBn: data.adminEmailSent
          ? `${app.applicationId} আবেদনের ইমেইল সফলভাবে পাঠানো হয়েছে।`
          : `${app.applicationId} আবেদনের ইমেইল পাঠানো যায়নি।`,
        messageEn: data.adminEmailSent
          ? `Email sent for ${app.applicationId}.`
          : `Email delivery failed for ${app.applicationId}.`,
        read: false,
        createdAt: serverTimestamp(),
      });
      await batch.commit();

      const updated: ApplicationRecord = {
        ...app,
        emailStatus: newEmailStatus,
        emailError: data.error || '',
      };
      setApplications((prev) => prev.map((item) => (item.applicationId === app.applicationId ? updated : item)));
      setSelectedApp(updated);
      void loadNotifications();
      notify(
        data.adminEmailSent ? 'ok' : 'err',
        data.adminEmailSent
          ? lang === 'bn' ? 'ইমেইল সফলভাবে পাঠানো হয়েছে।' : 'Email sent successfully.'
          : data.error || 'Email delivery failed.'
      );
    } catch {
      notify('err', lang === 'bn' ? 'ইমেইল সার্ভারে সমস্যা হয়েছে।' : 'Email server error.');
    } finally {
      setActionBusy(false);
    }
  };

  const exportCsv = () => {
    const headers = [
      'Application ID',
      'Form (EN)',
      'Form (BN)',
      'Category',
      'Full Name',
      "Father's Name",
      "Mother's Name",
      'Mobile',
      'Email',
      'DOB',
      'Gender',
      'Division',
      'District',
      'Address',
      'Status',
      'Email Status',
      'Submitted At',
    ];
    const rows = filteredApps.map((a) =>
      [
        a.applicationId,
        a.formTitleEn,
        a.formTitleBn,
        a.categoryId,
        a.fullName,
        a.fatherName || '',
        a.motherName || '',
        a.mobile,
        a.email || '',
        a.dob || '',
        a.gender || '',
        a.division || '',
        a.district || '',
        a.address || '',
        a.status,
        a.emailStatus,
        formatTimestamp(a.createdAt, 'en'),
      ]
        .map(csvCell)
        .join(',')
    );
    const csvContent = [headers.map(csvCell).join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `dream-apply-bd-applications-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const syncDefaultCatalog = async () => {
    setActionBusy(true);
    const synced: string[] = [];
    const failed: string[] = [];

    try {
      // 1. Categories batch
      try {
        const catBatch = writeBatch(db);
        for (const cat of DEFAULT_CATEGORIES) {
          catBatch.set(doc(db, 'categories', cat.id), { ...cat, updatedAt: serverTimestamp() });
        }
        await catBatch.commit();
        synced.push('categories');
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        const msg = err instanceof Error ? err.message : String(err);
        console.warn('Sync categories failed:', err);
        failed.push(`categories (${code || msg})`);
      }

      // 2. Forms batch
      try {
        const formBatch = writeBatch(db);
        for (const f of DEFAULT_FORMS) {
          formBatch.set(doc(db, 'forms', f.id), { ...f, updatedAt: serverTimestamp() });
        }
        await formBatch.commit();
        synced.push('forms');
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        const msg = err instanceof Error ? err.message : String(err);
        console.warn('Sync forms failed:', err);
        failed.push(`forms (${code || msg})`);
      }

      // 3. Notices batch (preserve publishedAt for existing notices)
      try {
        const noticeBatch = writeBatch(db);
        for (const n of DEFAULT_NOTICES) {
          const ref = doc(db, 'notices', n.id);
          const existingSnap = await getDoc(ref);
          if (existingSnap.exists()) {
            noticeBatch.update(ref, {
              titleBn: n.titleBn,
              titleEn: n.titleEn,
              bodyBn: n.bodyBn,
              bodyEn: n.bodyEn,
              category: n.category,
              important: n.important,
              active: n.active,
              updatedAt: serverTimestamp(),
            });
          } else {
            noticeBatch.set(ref, {
              id: n.id,
              titleBn: n.titleBn,
              titleEn: n.titleEn,
              bodyBn: n.bodyBn,
              bodyEn: n.bodyEn,
              category: n.category,
              important: n.important,
              active: n.active,
              publishedAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        }
        await noticeBatch.commit();
        synced.push('notices');
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        const msg = err instanceof Error ? err.message : String(err);
        console.warn('Sync notices failed:', err);
        failed.push(`notices (${code || msg})`);
      }

      onCatalogUpdated();
      void loadAdminCatalog();

      if (failed.length === 0) {
        notify(
          'ok',
          lang === 'bn'
            ? 'সকল ডিফল্ট ক্যাটাগরি, ফর্ম ও নোটিশ Firestore-এ সংরক্ষিত হয়েছে।'
            : 'Default categories, forms, and notices synced to Firestore.'
        );
      } else if (synced.length > 0) {
        setFeedbackMsg({
          type: 'err',
          text:
            lang === 'bn'
              ? `আংশিক সিঙ্ক হয়েছে। সফল: ${synced.join(', ')}। ব্যর্থ (Firestore Rules যাচাই করুন): ${failed.join(', ')}।`
              : `Partially synced. Succeeded: ${synced.join(', ')}. Failed (check Firestore Rules): ${failed.join(', ')}.`,
        });
      } else {
        setFeedbackMsg({
          type: 'err',
          text:
            lang === 'bn'
              ? `সিঙ্ক ব্যর্থ হয়েছে (Firestore Rules অনুমতি দিন): ${failed.join(', ')}।`
              : `Sync failed (check Firestore Rules): ${failed.join(', ')}.`,
        });
      }
    } finally {
      setActionBusy(false);
    }
  };

  const saveFormConfig = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingForm) return;
    setActionBusy(true);
    const safeId = slugifyId(editingForm.id || editingForm.titleEn);
    try {
      await setDoc(doc(db, 'forms', safeId), {
        id: safeId,
        categoryId: editingForm.categoryId,
        titleBn: editingForm.titleBn.trim().slice(0, 160),
        titleEn: editingForm.titleEn.trim().slice(0, 160),
        descriptionBn: editingForm.descriptionBn.trim().slice(0, 600),
        descriptionEn: editingForm.descriptionEn.trim().slice(0, 600),
        feeTextBn: editingForm.feeTextBn.trim().slice(0, 80) || 'বিনামূল্যে',
        feeTextEn: editingForm.feeTextEn.trim().slice(0, 80) || 'Free',
        deadline: editingForm.deadline.trim().slice(0, 60) || 'Ongoing',
        popular: Boolean(editingForm.popular),
        active: Boolean(editingForm.active),
        enabledFields: editingForm.enabledFields,
        requiredFields: editingForm.requiredFields,
        customFields: editingForm.customFields || [],
        updatedAt: serverTimestamp(),
      });
      setShowFormEditor(false);
      setEditingForm(null);
      onCatalogUpdated();
      void loadAdminCatalog();
      notify('ok', lang === 'bn' ? 'ফর্ম সংরক্ষিত হয়েছে।' : 'Form saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `forms/${safeId}`);
    } finally {
      setActionBusy(false);
    }
  };

  const deleteFormConfig = async (formId: string) => {
    if (!window.confirm(lang === 'bn' ? 'এই ফর্মটি মুছে ফেলবেন?' : 'Delete this form?')) return;
    setActionBusy(true);
    try {
      await deleteDoc(doc(db, 'forms', formId));
      onCatalogUpdated();
      void loadAdminCatalog();
      notify('ok', lang === 'bn' ? 'ফর্ম মুছে ফেলা হয়েছে।' : 'Form deleted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `forms/${formId}`);
    } finally {
      setActionBusy(false);
    }
  };

  const saveCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!catDraft) return;
    setActionBusy(true);
    const safeId = slugifyId(catDraft.id || catDraft.nameEn);
    try {
      await setDoc(doc(db, 'categories', safeId), {
        id: safeId,
        slug: safeId,
        nameBn: catDraft.nameBn.trim().slice(0, 120),
        nameEn: catDraft.nameEn.trim().slice(0, 120),
        descriptionBn: catDraft.descriptionBn.trim().slice(0, 400),
        descriptionEn: catDraft.descriptionEn.trim().slice(0, 400),
        icon: catDraft.icon || 'FileText',
        order: Number(catDraft.order) || 1,
        active: Boolean(catDraft.active),
        updatedAt: serverTimestamp(),
      });
      setCatDraft(null);
      onCatalogUpdated();
      void loadAdminCatalog();
      notify('ok', lang === 'bn' ? 'ক্যাটাগরি সংরক্ষিত হয়েছে।' : 'Category saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `categories/${safeId}`);
    } finally {
      setActionBusy(false);
    }
  };

  const deleteCategory = async (catId: string) => {
    if (!window.confirm(lang === 'bn' ? 'এই ক্যাটাগরি মুছে ফেলবেন?' : 'Delete this category?')) return;
    setActionBusy(true);
    try {
      await deleteDoc(doc(db, 'categories', catId));
      onCatalogUpdated();
      void loadAdminCatalog();
      notify('ok', lang === 'bn' ? 'ক্যাটাগরি মুছে ফেলা হয়েছে।' : 'Category deleted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `categories/${catId}`);
    } finally {
      setActionBusy(false);
    }
  };

  const saveNotice = async (e: FormEvent) => {
    e.preventDefault();
    if (!noticeDraft) return;
    setActionBusy(true);
    const safeId = slugifyId(noticeDraft.id || `notice-${Date.now()}`);
    try {
      const refDoc = doc(db, 'notices', safeId);
      const existingSnap = await getDoc(refDoc);
      if (existingSnap.exists()) {
        const batch = writeBatch(db);
        batch.update(refDoc, {
          titleBn: noticeDraft.titleBn.trim().slice(0, 200),
          titleEn: noticeDraft.titleEn.trim().slice(0, 200),
          bodyBn: noticeDraft.bodyBn.trim().slice(0, 1500),
          bodyEn: noticeDraft.bodyEn.trim().slice(0, 1500),
          category: noticeDraft.category.trim().slice(0, 60) || 'General',
          important: Boolean(noticeDraft.important),
          active: Boolean(noticeDraft.active),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      } else {
        await setDoc(refDoc, {
          id: safeId,
          titleBn: noticeDraft.titleBn.trim().slice(0, 200),
          titleEn: noticeDraft.titleEn.trim().slice(0, 200),
          bodyBn: noticeDraft.bodyBn.trim().slice(0, 1500),
          bodyEn: noticeDraft.bodyEn.trim().slice(0, 1500),
          category: noticeDraft.category.trim().slice(0, 60) || 'General',
          important: Boolean(noticeDraft.important),
          active: Boolean(noticeDraft.active),
          publishedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setNoticeDraft(null);
      onCatalogUpdated();
      void loadAdminCatalog();
      notify('ok', lang === 'bn' ? 'নোটিশ সংরক্ষিত হয়েছে।' : 'Notice saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `notices/${safeId}`);
    } finally {
      setActionBusy(false);
    }
  };

  const deleteNotice = async (noticeId: string) => {
    if (!window.confirm(lang === 'bn' ? 'এই নোটিশ মুছে ফেলবেন?' : 'Delete this notice?')) return;
    setActionBusy(true);
    try {
      await deleteDoc(doc(db, 'notices', noticeId));
      onCatalogUpdated();
      void loadAdminCatalog();
      notify('ok', lang === 'bn' ? 'নোটিশ মুছে ফেলা হয়েছে।' : 'Notice deleted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `notices/${noticeId}`);
    } finally {
      setActionBusy(false);
    }
  };

  const saveAdminSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail.trim())) {
      notify('err', lang === 'bn' ? 'সঠিক ইমেইল ঠিকানা দিন।' : 'Please enter a valid email address.');
      return;
    }
    setActionBusy(true);
    try {
      await setDoc(doc(db, 'settings', 'admin'), {
        adminEmail: adminEmail.trim().slice(0, 160),
        sendApplicantConfirmation: sendConfirmation,
        siteName: 'DREAM APPLY BD',
        updatedAt: serverTimestamp(),
      });
      notify('ok', lang === 'bn' ? 'অ্যাডমিন সেটিংস সংরক্ষিত হয়েছে।' : 'Admin settings saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/admin');
    } finally {
      setActionBusy(false);
    }
  };

  const savePublicSettings = async (e: FormEvent) => {
    e.preventDefault();
    setActionBusy(true);
    try {
      await setDoc(doc(db, 'settings', 'public'), {
        siteName: siteName.trim().slice(0, 80) || 'DREAM APPLY BD',
        taglineBn: taglineBn.trim().slice(0, 160),
        taglineEn: taglineEn.trim().slice(0, 160),
        supportPhone: supportPhone.trim().slice(0, 40),
        officeAddressBn: officeAddressBn.trim().slice(0, 300),
        officeAddressEn: officeAddressEn.trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      });
      onCatalogUpdated();
      notify('ok', lang === 'bn' ? 'পাবলিক সাইট সেটিংস সংরক্ষিত হয়েছে।' : 'Public site settings saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/public');
    } finally {
      setActionBusy(false);
    }
  };

  const markNotificationRead = async (notif: NotificationLogRecord) => {
    if (notif.read) return;
    setActionBusy(true);
    try {
      await updateDoc(doc(db, 'notifications', notif.id), { read: true });
      setNotifications((prev) =>
        prev.map((item) => (item.id === notif.id ? { ...item, read: true } : item))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${notif.id}`);
    } finally {
      setActionBusy(false);
    }
  };

  const markAllNotificationsRead = async () => {
    const unread = notifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    setActionBusy(true);
    try {
      const batch = writeBatch(db);
      for (const n of unread) {
        batch.update(doc(db, 'notifications', n.id), { read: true });
      }
      await batch.commit();
      setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
      notify('ok', lang === 'bn' ? 'সকল নোটিফিকেশন পঠিত হিসেবে চিহ্নিত।' : 'All notifications marked read.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'notifications');
    } finally {
      setActionBusy(false);
    }
  };

  const deleteNotification = async (id: string) => {
    setActionBusy(true);
    try {
      await deleteDoc(doc(db, 'notifications', id));
      setNotifications((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `notifications/${id}`);
    } finally {
      setActionBusy(false);
    }
  };

  const saveAdminUser = async (e: FormEvent) => {
    e.preventDefault();
    const uid = newAdminUid.trim();
    const email = newAdminEmail.trim();
    if (!/^[a-zA-Z0-9_-]{2,128}$/.test(uid)) {
      notify('err', lang === 'bn' ? 'সঠিক Firebase UID দিন।' : 'Enter a valid Firebase UID.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      notify('err', lang === 'bn' ? 'সঠিক ইমেইল দিন।' : 'Enter a valid email address.');
      return;
    }
    setActionBusy(true);
    try {
      await setDoc(doc(db, 'admins', uid), {
        uid,
        email: email.slice(0, 160),
        role: newAdminRole,
        isActive: true,
        createdAt: serverTimestamp(),
      });
      setNewAdminUid('');
      setNewAdminEmail('');
      await loadUsersAndAdmins();
      notify('ok', lang === 'bn' ? 'অ্যাডমিন সংরক্ষিত হয়েছে।' : 'Administrator saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `admins/${uid}`);
    } finally {
      setActionBusy(false);
    }
  };

  const removeAdminUser = async (uid: string) => {
    if (uid === user?.uid) {
      notify('err', lang === 'bn' ? 'আপনি নিজেকে মুছতে পারবেন না।' : 'You cannot remove yourself.');
      return;
    }
    if (!window.confirm(lang === 'bn' ? 'এই অ্যাডমিনকে অপসারণ করবেন?' : 'Remove this admin?')) return;
    setActionBusy(true);
    try {
      await deleteDoc(doc(db, 'admins', uid));
      setAdminsList((prev) => prev.filter((a) => a.uid !== uid));
      notify('ok', lang === 'bn' ? 'অ্যাডমিন অপসারণ করা হয়েছে।' : 'Administrator removed.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `admins/${uid}`);
    } finally {
      setActionBusy(false);
    }
  };

  const runFirestoreDiagnostics = async () => {
    setRunningDiag(true);
    const checks: { name: string; run: () => Promise<string> }[] = [
      {
        name: 'categories',
        run: async () => `${(await getDocs(query(collection(db, 'categories'), limit(50)))).size} docs`,
      },
      {
        name: 'forms',
        run: async () => `${(await getDocs(query(collection(db, 'forms'), limit(100)))).size} docs`,
      },
      {
        name: 'applications',
        run: async () => `${(await getDocs(query(collection(db, 'applications'), limit(50)))).size} docs`,
      },
      {
        name: 'notices',
        run: async () => `${(await getDocs(query(collection(db, 'notices'), limit(50)))).size} docs`,
      },
      {
        name: 'notifications',
        run: async () => `${(await getDocs(query(collection(db, 'notifications'), limit(50)))).size} docs`,
      },
      {
        name: 'users',
        run: async () => `${(await getDocs(query(collection(db, 'users'), limit(50)))).size} docs`,
      },
      {
        name: 'admins',
        run: async () => `${(await getDocs(query(collection(db, 'admins'), limit(50)))).size} docs`,
      },
      {
        name: 'settings/admin',
        run: async () => ((await getDoc(doc(db, 'settings', 'admin'))).exists() ? 'exists' : 'ready (empty)'),
      },
      {
        name: 'settings/public',
        run: async () => ((await getDoc(doc(db, 'settings', 'public'))).exists() ? 'exists' : 'ready (empty)'),
      },
    ];

    const out: DiagResult[] = [];
    for (const c of checks) {
      try {
        const countText = await c.run();
        out.push({ collection: c.name, ok: true, countText });
      } catch (err) {
        out.push({
          collection: c.name,
          ok: false,
          countText: err instanceof Error ? err.message : 'Error',
        });
      }
    }
    setDiagResults(out);
    setRunningDiag(false);
  };

  if (!authReady || checkingRole) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6">
        <Loader2 className="w-7 h-7 animate-spin text-blue-700 dark:text-blue-400" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 space-y-5">
          <div className="text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center">
              <Lock className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'অ্যাডমিন ড্যাশবোর্ড লগইন' : 'Admin Dashboard Sign In'}
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {lang === 'bn'
                  ? 'অনুমোদিত ইমেইল/পাসওয়ার্ড অথবা গুগল অ্যাকাউন্ট দিয়ে প্রবেশ করুন।'
                  : 'Sign in with an authorized email/password or Google administrator account.'}
              </p>
            </div>
          </div>

          {loginError && (
            <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 p-3 rounded-lg text-left leading-relaxed break-words">
              {loginError}
            </p>
          )}

          {loginInfo && (
            <p className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 p-3 rounded-lg text-left leading-relaxed break-words">
              {loginInfo}
            </p>
          )}

          <form onSubmit={handleEmailPasswordLogin} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {lang === 'bn' ? 'অ্যাডমিন ইমেইল' : 'Admin Email'}
              </label>
              <input
                type="email"
                autoComplete="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="admin@example.com"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {lang === 'bn' ? 'পাসওয়ার্ড' : 'Password'}
              </label>
              <input
                type="password"
                autoComplete="current-password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <button
              type="submit"
              disabled={signingIn}
              className="w-full py-3 px-4 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {signingIn && <Loader2 className="w-4 h-4 animate-spin" />}
              {lang === 'bn' ? 'ইমেইল দিয়ে লগইন করুন' : 'Sign in with Email'}
            </button>
            <div className="flex items-center justify-between text-[11px] pt-1">
              <span className="font-mono text-slate-400">Project: dream-apply-bd</span>
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void handlePasswordReset()}
                className="text-blue-700 dark:text-blue-400 font-semibold hover:underline cursor-pointer"
              >
                {lang === 'bn' ? 'পাসওয়ার্ড রিসেট ইমেইল পাঠান' : 'Send Password Reset Email'}
              </button>
            </div>
          </form>

          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            <span>{lang === 'bn' ? 'অথবা' : 'OR'}</span>
            <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>

          <button
            type="button"
            disabled={signingIn}
            onClick={handleGoogleLogin}
            className="w-full py-3 px-4 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            {lang === 'bn' ? 'Google দিয়ে লগইন করুন' : 'Sign in with Google'}
          </button>
        </div>
      </div>
    );
  }

  if (!isAdminVerified) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
            <XCircle className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'অ্যাডমিন যাচাই ব্যর্থ হয়েছে' : 'Admin Access Denied'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {adminCheckError ||
              (lang === 'bn'
                ? `"${user.email}" অ্যাকাউন্টটি Firestore admins/${user.uid} ডকুমেন্টে সক্রিয় অ্যাডমিন হিসেবে যাচাই হয়নি।`
                : `The account "${user.email}" is not verified as an active admin in Firestore admins/${user.uid}.`)}
          </p>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-left space-y-1">
            <p className="text-slate-500 dark:text-slate-400 font-semibold">Firebase Project:</p>
            <p className="font-mono text-slate-800 dark:text-slate-200">dream-apply-bd</p>
            <p className="text-slate-500 dark:text-slate-400 font-semibold pt-1">Auth Email:</p>
            <p className="font-mono break-all text-slate-800 dark:text-slate-200">{user.email || '—'}</p>
            <p className="text-slate-500 dark:text-slate-400 font-semibold pt-1">Auth UID (Document ID):</p>
            <p className="font-mono break-all text-slate-800 dark:text-slate-200">{user.uid}</p>
            <p className="text-slate-500 dark:text-slate-400 pt-1">
              {lang === 'bn'
                ? `প্রয়োজনীয় Firestore পাথ: admins/${user.uid} এবং ফিল্ড: role="admin", isActive=true (boolean)।`
                : `Required Firestore path: admins/${user.uid} with fields role="admin" and isActive=true (boolean).`}
            </p>
          </div>
          {verificationSentMsg && (
            <p className="text-xs text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 p-2.5 rounded-lg">
              {verificationSentMsg}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => void verifyAdminDocument(user)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {lang === 'bn' ? 'আবার যাচাই করুন' : 'Re-check Admin Access'}
            </button>
            {!user.emailVerified && (
              <button
                type="button"
                onClick={() => void handleSendVerification()}
                className="px-4 py-2.5 text-xs font-semibold text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-800 rounded-lg cursor-pointer"
              >
                {lang === 'bn' ? 'ভেরিফিকেশন ইমেইল পাঠান' : 'Send Verification Email'}
              </button>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-slate-900 dark:bg-slate-700 text-white rounded-lg cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              {lang === 'bn' ? 'সাইন আউট' : 'Sign Out'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Top Workspace Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
            DREAM APPLY BD · {user.email}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-0.5">
            {lang === 'bn' ? 'অ্যাডমিন ড্যাশবোর্ড' : 'Admin Dashboard'}
          </h1>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => void syncDefaultCatalog()}
            disabled={actionBusy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 rounded-lg hover:bg-blue-100 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${actionBusy ? 'animate-spin' : ''}`} />
            {lang === 'bn' ? 'ডিফল্ট ফর্ম সিঙ্ক করুন' : 'Sync Default Catalog'}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            {lang === 'bn' ? 'সাইন আউট' : 'Sign Out'}
          </button>
        </div>
      </div>

      {feedbackMsg && (
        <div
          className={`p-3.5 rounded-xl text-sm font-medium border ${
            feedbackMsg.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200'
          }`}
        >
          {feedbackMsg.text}
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'মোট আবেদন' : 'Total Applications'}
          </p>
          <p className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
            {kpis.total}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'অপেক্ষমাণ / পর্যালোচনাধীন' : 'Pending / Review'}
          </p>
          <p className="text-3xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-1">
            {kpis.pending}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'অনুমোদিত' : 'Approved'}
          </p>
          <p className="text-3xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
            {kpis.approved}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'বাতিলকৃত' : 'Rejected'}
          </p>
          <p className="text-3xl font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400 mt-1">
            {kpis.rejected}
          </p>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex flex-wrap gap-1.5 p-1.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-fit max-w-full">
        {(
          [
            { id: 'applications', labelBn: 'আবেদনসমূহ', labelEn: 'Applications', icon: FileText },
            { id: 'forms', labelBn: 'ফর্ম ব্যবস্থাপনা', labelEn: 'Forms', icon: FolderKanban },
            { id: 'categories', labelBn: 'ক্যাটাগরি', labelEn: 'Categories', icon: FolderKanban },
            { id: 'notices', labelBn: 'নোটিশ', labelEn: 'Notices', icon: Megaphone },
            { id: 'notifications', labelBn: 'নোটিফিকেশন', labelEn: 'Notifications', icon: Bell },
            { id: 'users', labelBn: 'ব্যবহারকারী ও অ্যাডমিন', labelEn: 'Users & Admins', icon: Users },
            { id: 'settings', labelBn: 'সেটিংস', labelEn: 'Settings', icon: Settings },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {lang === 'bn' ? tab.labelBn : tab.labelEn}
              {tab.id === 'notifications' && unreadNotifCount > 0 && (
                <span className="ml-1 font-mono text-[11px] font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                  ({unreadNotifCount})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Applications Tab */}
      {activeTab === 'applications' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          {/* Quick Status View Tabs: All / Pending / Approved / Rejected */}
          <div className="px-4 sm:px-5 pt-4 flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
            {(
              [
                { id: 'all', bn: 'সকল আবেদন', en: 'All', count: kpis.total, activeCls: 'bg-blue-700 text-white border-blue-700' },
                { id: 'pending_group', bn: 'অপেক্ষমাণ (Pending)', en: 'Pending', count: kpis.pending, activeCls: 'bg-amber-600 text-white border-amber-600' },
                { id: 'approved', bn: 'অনুমোদিত (Approved)', en: 'Approved', count: kpis.approved, activeCls: 'bg-emerald-600 text-white border-emerald-600' },
                { id: 'rejected', bn: 'বাতিলকৃত (Rejected)', en: 'Rejected', count: kpis.rejected, activeCls: 'bg-rose-600 text-white border-rose-600' },
              ] as const
            ).map((tab) => {
              const isActive = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? tab.activeCls
                      : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{lang === 'bn' ? tab.bn : tab.en}</span>
                  <span className="font-mono tabular-nums opacity-90">({tab.count})</span>
                </button>
              );
            })}
          </div>

          <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row gap-3 justify-between">
            <div className="flex flex-col sm:flex-row gap-3 flex-1">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={appSearch}
                  onChange={(e) => setAppSearch(e.target.value)}
                  placeholder={lang === 'bn' ? 'আইডি, নাম, মোবাইল বা ইমেইল খুঁজুন...' : 'Search ID, name, mobile, email...'}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'pending_group' | ApplicationStatus)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="all">{lang === 'bn' ? 'সকল স্ট্যাটাস' : 'All Statuses'}</option>
                <option value="pending_group">{lang === 'bn' ? 'অপেক্ষমাণ / পর্যালোচনাধীন' : 'All Pending / Review'}</option>
                {STATUS_ORDER.map((st) => (
                  <option key={st} value={st}>
                    {lang === 'bn' ? STATUS_LABELS[st].bn : STATUS_LABELS[st].en}
                  </option>
                ))}
              </select>
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="all">{lang === 'bn' ? 'সকল ক্যাটাগরি' : 'All Categories'}</option>
                {adminCategories.map((c, idx) => (
                  <option key={c.id || `cat-${idx}`} value={c.id}>
                    {lang === 'bn' ? c.nameBn || c.id : c.nameEn || c.id}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void loadApplications()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingApps ? 'animate-spin' : ''}`} />
                {lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}
              </button>
              <button
                type="button"
                onClick={exportCsv}
                disabled={filteredApps.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'CSV এক্সপোর্ট' : 'Export CSV'}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            {loadingApps ? (
              <div className="p-12 text-center">
                <Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-700" />
              </div>
            ) : filteredApps.length === 0 ? (
              <div className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'এই তালিকায় কোনো আবেদন পাওয়া যায়নি।' : 'No applications found in this view.'}
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Application ID</th>
                    <th className="py-3 px-4 font-semibold">{lang === 'bn' ? 'আবেদনকারী' : 'Applicant'}</th>
                    <th className="py-3 px-4 font-semibold">{lang === 'bn' ? 'মোবাইল ও ইমেইল' : 'Mobile & Email'}</th>
                    <th className="py-3 px-4 font-semibold">{lang === 'bn' ? 'ফর্ম' : 'Form'}</th>
                    <th className="py-3 px-4 font-semibold">{lang === 'bn' ? 'স্ট্যাটাস' : 'Status'}</th>
                    <th className="py-3 px-4 font-semibold">{lang === 'bn' ? 'তারিখ / সিদ্ধান্ত' : 'Date / Decided'}</th>
                    <th className="py-3 px-4 font-semibold text-right">{lang === 'bn' ? 'অনুমোদন / বাতিল' : 'Decision'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredApps.map((app) => {
                    const sm = STATUS_LABELS[app.status];
                    const finalized = isFinalizedStatus(app.status);
                    return (
                      <tr key={app.applicationId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4 font-mono font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">
                          {app.applicationId}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                          {app.fullName}
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          <div className="font-mono">{app.mobile}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 max-w-[180px] truncate">
                            {app.email || '—'}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-[180px] truncate">
                          {lang === 'bn' ? app.formTitleBn : app.formTitleEn}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className={`font-semibold ${sm.tone} px-2 py-1 rounded`}>
                            {lang === 'bn' ? sm.bn : sm.en}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                          <div>{formatTimestamp(app.createdAt, lang)}</div>
                          {app.decidedAt && (
                            <div className="text-[11px] text-slate-400 dark:text-slate-500">
                              {lang === 'bn' ? 'সিদ্ধান্ত:' : 'Decided:'} {formatTimestamp(app.decidedAt, lang)}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {!finalized ? (
                              <>
                                <button
                                  type="button"
                                  disabled={actionBusy}
                                  onClick={() => openApproveModal(app)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-lg cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  disabled={actionBusy}
                                  onClick={() => openRejectModal(app)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-lg cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                  Reject
                                </button>
                              </>
                            ) : (
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg ${
                                  app.status === 'approved'
                                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900'
                                    : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900'
                                }`}
                              >
                                <Lock className="w-3 h-3" />
                                {lang === 'bn' ? 'সিদ্ধান্ত সম্পন্ন' : 'Finalized'}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => openAppDetails(app)}
                              className="px-2.5 py-1.5 font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                            >
                              {lang === 'bn' ? 'বিস্তারিত' : 'View'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Forms Management Tab */}
      {activeTab === 'forms' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center gap-3">
            <p className="text-sm text-slate-600 dark:text-slate-400 tabular-nums">
              {adminForms.length} {lang === 'bn' ? 'টি ফর্ম' : 'forms configured'}
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingForm({
                  id: '',
                  categoryId: adminCategories[0]?.id || 'education',
                  titleBn: '',
                  titleEn: '',
                  descriptionBn: '',
                  descriptionEn: '',
                  feeTextBn: 'বিনামূল্যে',
                  feeTextEn: 'Free',
                  deadline: 'Ongoing',
                  popular: false,
                  active: true,
                  enabledFields: ['fullName', 'mobile', 'email', 'division', 'district', 'details'],
                  requiredFields: ['fullName', 'mobile'],
                  customFields: [],
                });
                setShowFormEditor(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {lang === 'bn' ? 'নতুন ফর্ম তৈরি করুন' : 'Create Form'}
            </button>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-200 dark:divide-slate-800">
            {adminForms.map((f) => (
              <div key={f.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {f.categoryId} · {f.active ? (lang === 'bn' ? 'সক্রিয়' : 'Active') : (lang === 'bn' ? 'নিষ্ক্রিয়' : 'Hidden')} · {f.deadline}
                  </p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                    {f.titleBn} <span className="text-slate-400 font-normal">/ {f.titleEn}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingForm({ ...f });
                      setShowFormEditor(true);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    {lang === 'bn' ? 'সম্পাদনা' : 'Edit'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteFormConfig(f.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-rose-600 border border-rose-200 dark:border-rose-900 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {lang === 'bn' ? 'মুছুন' : 'Delete'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Categories Tab */}
      {activeTab === 'categories' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                setCatDraft({
                  id: '',
                  slug: '',
                  nameBn: '',
                  nameEn: '',
                  descriptionBn: '',
                  descriptionEn: '',
                  icon: 'FileText',
                  order: adminCategories.length + 1,
                  active: true,
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {lang === 'bn' ? 'নতুন ক্যাটাগরি' : 'Add Category'}
            </button>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-200 dark:divide-slate-800">
            {adminCategories.map((cat) => (
              <div key={cat.id} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {cat.nameBn} <span className="font-normal text-slate-400">/ {cat.nameEn}</span>
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    {cat.id} · Order {cat.order} · {cat.active ? 'Active' : 'Hidden'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCatDraft({ ...cat })}
                    className="px-3 py-1.5 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
                  >
                    {lang === 'bn' ? 'সম্পাদনা' : 'Edit'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteCategory(cat.id)}
                    className="px-3 py-1.5 text-xs font-semibold text-rose-600 border border-rose-200 dark:border-rose-900 rounded-lg cursor-pointer"
                  >
                    {lang === 'bn' ? 'মুছুন' : 'Delete'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Notices Tab */}
      {activeTab === 'notices' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                setNoticeDraft({
                  id: `notice-${Date.now()}`,
                  titleBn: '',
                  titleEn: '',
                  bodyBn: '',
                  bodyEn: '',
                  category: 'General',
                  important: false,
                  active: true,
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {lang === 'bn' ? 'নতুন নোটিশ প্রকাশ করুন' : 'Add Notice'}
            </button>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-200 dark:divide-slate-800">
            {adminNotices.map((n) => (
              <div key={n.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {n.category} {n.important ? '· Important' : ''} · {n.active ? 'Active' : 'Hidden'}
                  </p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                    {lang === 'bn' ? n.titleBn : n.titleEn}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setNoticeDraft({ ...n })}
                    className="px-3 py-1.5 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
                  >
                    {lang === 'bn' ? 'সম্পাদনা' : 'Edit'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteNotice(n.id)}
                    className="px-3 py-1.5 text-xs font-semibold text-rose-600 border border-rose-200 dark:border-rose-900 rounded-lg cursor-pointer"
                  >
                    {lang === 'bn' ? 'মুছুন' : 'Delete'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Notifications Tab */}
      {activeTab === 'notifications' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600 dark:text-slate-400 tabular-nums">
              {unreadNotifCount} {lang === 'bn' ? 'টি অপঠিত নোটিফিকেশন' : 'unread notifications'}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void loadNotifications()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingNotifs ? 'animate-spin' : ''}`} />
                {lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}
              </button>
              <button
                type="button"
                disabled={unreadNotifCount === 0 || actionBusy}
                onClick={() => void markAllNotificationsRead()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'সব পঠিত করুন' : 'Mark All Read'}
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-200 dark:divide-slate-800">
            {loadingNotifs ? (
              <div className="p-10 text-center">
                <Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-700" />
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'এখনও কোনো নোটিফিকেশন নেই।' : 'No notifications yet.'}
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    !n.read ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''
                  }`}
                >
                  <div className="space-y-1">
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      {n.type} · {n.applicationId} · {formatTimestamp(n.createdAt, lang)}
                    </p>
                    <p
                      className={`text-sm ${
                        !n.read
                          ? 'font-bold text-slate-900 dark:text-white'
                          : 'font-medium text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {lang === 'bn' ? n.messageBn : n.messageEn}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!n.read && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void markNotificationRead(n)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-900 rounded-lg cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        {lang === 'bn' ? 'পঠিত' : 'Read'}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void deleteNotification(n.id)}
                      className="px-3 py-1.5 text-xs font-semibold text-rose-600 border border-rose-200 dark:border-rose-900 rounded-lg cursor-pointer"
                    >
                      {lang === 'bn' ? 'মুছুন' : 'Delete'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Users & Admins Tab */}
      {activeTab === 'users' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Shield className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                {lang === 'bn' ? 'অ্যাডমিন তালিকা (admins)' : 'Administrators (admins)'}
              </h2>
              <button
                type="button"
                onClick={() => void loadUsersAndAdmins()}
                className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
                aria-label="Refresh users and admins"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingUsers ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <form onSubmit={saveAdminUser} className="space-y-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'নতুন অ্যাডমিন যোগ করুন' : 'Add / Update Admin'}
              </p>
              <input
                required
                placeholder="Firebase User UID"
                value={newAdminUid}
                onChange={(e) => setNewAdminUid(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  required
                  type="email"
                  placeholder="admin@email.com"
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  className="sm:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <select
                  value={newAdminRole}
                  onChange={(e) => setNewAdminRole(e.target.value as 'admin' | 'super_admin')}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="admin">admin</option>
                  <option value="super_admin">super_admin</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={actionBusy}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
              >
                {lang === 'bn' ? 'অ্যাডমিন সংরক্ষণ করুন' : 'Save Admin'}
              </button>
            </form>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {adminsList.length === 0 ? (
                <p className="py-4 text-slate-500 dark:text-slate-400">
                  {lang === 'bn'
                    ? 'অতিরিক্ত কোনো অ্যাডমিন ডকুমেন্ট নেই (ভেরিফায়েড প্রধান অ্যাডমিন ইমেইলসমূহ সর্বদা সক্রিয়)।'
                    : 'No extra admin records yet (verified primary admin emails are permanently active).'}
                </p>
              ) : (
                adminsList.map((a) => (
                  <div key={a.uid} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-white truncate">
                        {a.email}
                      </p>
                      <p className="text-slate-500 dark:text-slate-400 font-mono truncate">
                        {a.uid} · {a.role}
                      </p>
                    </div>
                    {a.uid !== user.uid && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void removeAdminUser(a.uid)}
                        className="px-2.5 py-1 text-rose-600 border border-rose-200 dark:border-rose-900 rounded cursor-pointer shrink-0"
                      >
                        {lang === 'bn' ? 'অপসারণ' : 'Remove'}
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-700 dark:text-blue-400" />
              {lang === 'bn' ? 'সাইন-ইন ব্যবহারকারী (users)' : 'Signed-In Users (users)'}
            </h2>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {loadingUsers ? (
                <div className="py-6 text-center">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto text-blue-700" />
                </div>
              ) : usersList.length === 0 ? (
                <p className="py-4 text-slate-500 dark:text-slate-400">
                  {lang === 'bn' ? 'এখনও কোনো ব্যবহারকারী রেকর্ড নেই।' : 'No user profiles recorded yet.'}
                </p>
              ) : (
                usersList.map((u) => (
                  <div key={u.uid} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-white truncate">
                        {u.displayName || u.email || 'User'}
                      </p>
                      <p className="text-slate-500 dark:text-slate-400 truncate">
                        {u.email || '—'} · <span className="font-mono">{u.uid}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setNewAdminUid(u.uid);
                        if (u.email) setNewAdminEmail(u.email);
                      }}
                      className="text-blue-700 dark:text-blue-400 font-semibold hover:underline shrink-0 cursor-pointer"
                    >
                      {lang === 'bn' ? 'UID নিন' : 'Use UID'}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Settings Tab */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={saveAdminSettings}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5"
          >
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'অ্যাডমিন ইমেইল কনফিগারেশন (settings/admin)' : 'Admin Email Settings (settings/admin)'}
            </h2>
            <div>
              <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                {lang === 'bn' ? 'অ্যাডমিন ইমেইল' : 'Admin Email Destination'}
              </label>
              <input
                type="email"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={sendConfirmation}
                onChange={(e) => setSendConfirmation(e.target.checked)}
                className="w-4 h-4 accent-blue-700"
              />
              <span className="text-sm text-slate-700 dark:text-slate-300">
                {lang === 'bn'
                  ? 'আবেদনকারীর ইমেইলে নিশ্চিতকরণ বার্তা পাঠান'
                  : 'Send confirmation email to applicants when provided'}
              </span>
            </label>
            <button
              type="submit"
              disabled={actionBusy}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              {lang === 'bn' ? 'সেটিংস সংরক্ষণ করুন' : 'Save Admin Settings'}
            </button>
          </form>

          <form
            onSubmit={savePublicSettings}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
          >
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'পাবলিক সাইট তথ্য (settings/public)' : 'Public Site Info (settings/public)'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">{lang === 'bn' ? 'ওয়েবসাইটের নাম' : 'Site Name'}</label>
                <input
                  value={siteName}
                  onChange={(e) => setSiteName(e.target.value)}
                  maxLength={80}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">{lang === 'bn' ? 'সহায়তা ফোন' : 'Support Phone'}</label>
                <input
                  value={supportPhone}
                  onChange={(e) => setSupportPhone(e.target.value)}
                  maxLength={40}
                  placeholder="01XXXXXXXXX"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">{lang === 'bn' ? 'ট্যাগলাইন (বাংলা)' : 'Tagline (BN)'}</label>
                <input
                  value={taglineBn}
                  onChange={(e) => setTaglineBn(e.target.value)}
                  maxLength={160}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">{lang === 'bn' ? 'ট্যাগলাইন (English)' : 'Tagline (EN)'}</label>
                <input
                  value={taglineEn}
                  onChange={(e) => setTaglineEn(e.target.value)}
                  maxLength={160}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">{lang === 'bn' ? 'ঠিকানা (বাংলা)' : 'Address (BN)'}</label>
                <input
                  value={officeAddressBn}
                  onChange={(e) => setOfficeAddressBn(e.target.value)}
                  maxLength={300}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">{lang === 'bn' ? 'ঠিকানা (English)' : 'Address (EN)'}</label>
                <input
                  value={officeAddressEn}
                  onChange={(e) => setOfficeAddressEn(e.target.value)}
                  maxLength={300}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={actionBusy}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              {lang === 'bn' ? 'পাবলিক সেটিংস সংরক্ষণ করুন' : 'Save Public Settings'}
            </button>
          </form>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'সার্ভার ইমেইল সেবার অবস্থা' : 'Server Email Delivery Status'}
            </h2>
            <div
              className={`p-4 rounded-xl border flex items-start gap-3 text-sm ${
                emailHealthConfigured
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200'
                  : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200'
              }`}
            >
              {emailHealthConfigured ? (
                <MailCheck className="w-5 h-5 shrink-0 mt-0.5" />
              ) : (
                <MailWarning className="w-5 h-5 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <p className="font-semibold">
                  {emailHealthConfigured
                    ? lang === 'bn'
                      ? 'Resend API Key সার্ভারে সেট করা আছে।'
                      : 'Resend API Key is configured on the server.'
                    : lang === 'bn'
                      ? 'RESEND_API_KEY এখনও সেট করা হয়নি।'
                      : 'RESEND_API_KEY is not configured yet.'}
                </p>
                <p className="text-xs opacity-90">
                  {lang === 'bn'
                    ? 'Settings → Secrets এ RESEND_API_KEY, RESEND_FROM_EMAIL এবং ADMIN_EMAIL যোগ করুন।'
                    : 'Add RESEND_API_KEY, RESEND_FROM_EMAIL, and ADMIN_EMAIL inside server environment secrets.'}
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {lang === 'bn'
                ? 'এই ওয়েবসাইট শুধুমাত্র Firebase Cloud Firestore ব্যবহার করে (কোনো Firebase Storage বা ছবি/PDF আপলোড নেই)। বিস্তারিত SETUP_GUIDE.md ফাইলে দেওয়া আছে।'
                : 'This portal uses Firebase Cloud Firestore only (no Firebase Storage or file uploads). See SETUP_GUIDE.md for Resend and Cloud Functions deployment details.'}
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Database className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                {lang === 'bn' ? 'Firestore সংযোগ পরীক্ষা' : 'Firestore Connection Test'}
              </h2>
              <button
                type="button"
                disabled={runningDiag}
                onClick={() => void runFirestoreDiagnostics()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                <Activity className={`w-3.5 h-3.5 ${runningDiag ? 'animate-spin' : ''}`} />
                {lang === 'bn' ? 'পরীক্ষা চালান' : 'Run Test'}
              </button>
            </div>
            {diagResults ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {diagResults.map((r) => (
                  <div
                    key={r.collection}
                    className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 ${
                      r.ok
                        ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200'
                        : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900 text-rose-900 dark:text-rose-200'
                    }`}
                  >
                    <span className="font-mono font-semibold">{r.collection}</span>
                    <span className="truncate">{r.ok ? `OK (${r.countText})` : 'FAIL'}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'applications, categories, forms, users, admins, notifications, notices ও settings কালেকশনগুলোর লাইভ সংযোগ পরীক্ষা করুন।'
                  : 'Test live read connectivity across applications, categories, forms, users, admins, notifications, notices, and settings.'}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Application Detail Modal */}
      {selectedApp && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <p className="text-xs font-mono text-blue-700 dark:text-blue-400 font-semibold">
                  {selectedApp.applicationId}
                </p>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                  {selectedApp.fullName}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'bn' ? selectedApp.formTitleBn : selectedApp.formTitleEn}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {[
                ['Mobile', selectedApp.mobile],
                ['Email', selectedApp.email],
                ["Father's Name", selectedApp.fatherName],
                ["Mother's Name", selectedApp.motherName],
                ['Date of Birth', selectedApp.dob],
                ['Gender', selectedApp.gender],
                ['Division', selectedApp.division],
                ['District', selectedApp.district],
                ['Address', selectedApp.address],
                ['Email Status', selectedApp.emailStatus],
              ]
                .filter(([, val]) => val)
                .map(([label, val]) => (
                  <div key={label} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                    <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
                    <dd className="font-semibold text-slate-900 dark:text-white mt-0.5 break-words">{val}</dd>
                  </div>
                ))}
            </dl>

            {selectedApp.customData && Object.keys(selectedApp.customData).length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'অতিরিক্ত তথ্য' : 'Additional Details'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {Object.entries(selectedApp.customData).map(([k, v]) => (
                    <div key={k} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                      <span className="text-slate-500 dark:text-slate-400">{k}: </span>
                      <span className="font-medium text-slate-900 dark:text-white break-words">{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedApp.details && (
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 text-xs">
                <p className="text-slate-500 dark:text-slate-400 mb-1">{lang === 'bn' ? 'বিবরণ' : 'Details'}</p>
                <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap">{selectedApp.details}</p>
              </div>
            )}

            <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
              {isFinalizedStatus(selectedApp.status) && (
                <div
                  className={`p-3.5 rounded-xl border text-xs space-y-1 ${
                    selectedApp.status === 'approved'
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200'
                      : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900 text-rose-900 dark:text-rose-200'
                  }`}
                >
                  <p className="font-bold flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    {lang === 'bn'
                      ? `চূড়ান্ত সিদ্ধান্ত: ${selectedApp.status === 'approved' ? 'অনুমোদিত (Approved)' : 'বাতিলকৃত (Rejected)'}`
                      : `Final Decision: ${selectedApp.status === 'approved' ? 'Approved' : 'Rejected'}`}
                  </p>
                  {selectedApp.decidedAt && (
                    <p className="tabular-nums">
                      {lang === 'bn' ? 'সিদ্ধান্তের সময়:' : 'Decided At:'}{' '}
                      {formatTimestamp(selectedApp.decidedAt, lang)}
                    </p>
                  )}
                  {selectedApp.decidedBy && (
                    <p>
                      {lang === 'bn' ? 'অ্যাডমিন:' : 'Decided By:'} {selectedApp.decidedBy}
                    </p>
                  )}
                  {selectedApp.decisionReason && (
                    <p className="pt-1 whitespace-pre-wrap">
                      <span className="font-semibold">
                        {lang === 'bn' ? 'বাতিলের কারণ:' : 'Rejection Reason:'}
                      </span>{' '}
                      {selectedApp.decisionReason}
                    </p>
                  )}
                </div>
              )}

              {!isFinalizedStatus(selectedApp.status) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">{lang === 'bn' ? 'মন্তব্য (বাংলা)' : 'Remark (Bengali)'}</label>
                    <input
                      type="text"
                      value={remarkBn}
                      onChange={(e) => setRemarkBn(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">{lang === 'bn' ? 'মন্তব্য (English)' : 'Remark (English)'}</label>
                    <input
                      type="text"
                      value={remarkEn}
                      onChange={(e) => setRemarkEn(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={actionBusy || isFinalizedStatus(selectedApp.status)}
                  onClick={() => openApproveModal(selectedApp)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {lang === 'bn' ? 'Approve (অনুমোদন)' : 'Approve'}
                </button>
                <button
                  type="button"
                  disabled={actionBusy || isFinalizedStatus(selectedApp.status)}
                  onClick={() => openRejectModal(selectedApp)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  {lang === 'bn' ? 'Reject (বাতিল)' : 'Reject'}
                </button>
                <button
                  type="button"
                  disabled={actionBusy || isFinalizedStatus(selectedApp.status)}
                  onClick={() => void updateApplicationStatus(selectedApp, 'under_review')}
                  className="px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg cursor-pointer"
                >
                  {lang === 'bn' ? 'পর্যালোচনাধীন' : 'Under Review'}
                </button>
                <button
                  type="button"
                  disabled={actionBusy || isFinalizedStatus(selectedApp.status)}
                  onClick={() => void updateApplicationStatus(selectedApp, 'pending')}
                  className="px-4 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg cursor-pointer"
                >
                  {lang === 'bn' ? 'অপেক্ষমাণ' : 'Pending'}
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => void retryEmailDispatch(selectedApp)}
                  className="px-4 py-2 text-xs font-semibold text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-800 rounded-lg cursor-pointer"
                >
                  {lang === 'bn' ? 'ইমেইল আবার পাঠান' : 'Resend Email'}
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => void deleteApplication(selectedApp)}
                  className="ml-auto px-4 py-2 text-xs font-semibold text-rose-600 border border-rose-200 dark:border-rose-900 rounded-lg cursor-pointer"
                >
                  {lang === 'bn' ? 'মুছে ফেলুন' : 'Delete'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Approve Confirmation Modal */}
      {approveTarget && (
        <div className="fixed inset-0 z-[60] bg-slate-950/70 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {lang === 'bn' ? 'আবেদন অনুমোদন নিশ্চিত করুন' : 'Confirm Application Approval'}
                  </h3>
                  <p className="text-xs font-mono text-blue-700 dark:text-blue-400">
                    {approveTarget.applicationId}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => setApproveTarget(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
              <p>
                <span className="text-slate-500">{lang === 'bn' ? 'নাম:' : 'Applicant:'}</span>{' '}
                <strong className="text-slate-900 dark:text-white">{approveTarget.fullName}</strong>
              </p>
              <p>
                <span className="text-slate-500">{lang === 'bn' ? 'মোবাইল:' : 'Mobile:'}</span>{' '}
                <span className="font-mono">{approveTarget.mobile}</span>
              </p>
              <p>
                <span className="text-slate-500">{lang === 'bn' ? 'ইমেইল:' : 'Email:'}</span>{' '}
                <span>{approveTarget.email || (lang === 'bn' ? 'দেওয়া হয়নি' : 'Not provided')}</span>
              </p>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {isValidApplicantEmail(approveTarget.email)
                ? lang === 'bn'
                  ? 'অনুমোদন করলে স্ট্যাটাস "approved" হবে এবং আবেদনকারীর ইমেইলে Approval Notification পাঠানো হবে। সিদ্ধান্তটি চূড়ান্ত ও পুনরায় পরিবর্তন করা যাবে না।'
                  : 'Approving will set the status to "approved" and send an Approval Notification email to the applicant. This decision is final and locked.'
                : lang === 'bn'
                  ? 'অনুমোদন করলে স্ট্যাটাস "approved" হবে। আবেদনকারীর ইমেইল না থাকায় কোনো ইমেইল পাঠানো হবে না। সিদ্ধান্তটি চূড়ান্ত ও পুনরায় পরিবর্তন করা যাবে না।'
                  : 'Approving will set the status to "approved". No email will be sent because no applicant email is present. This decision is final and locked.'}
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => setApproveTarget(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => void finalizeApplicationDecision(approveTarget, 'approved')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                {actionBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {lang === 'bn' ? 'হ্যাঁ, Approve করুন' : 'Confirm Approve'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-[60] bg-slate-950/70 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void finalizeApplicationDecision(rejectTarget, 'rejected', rejectReason);
            }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <XCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {lang === 'bn' ? 'আবেদন বাতিলের কারণ লিখুন' : 'Reject Application'}
                  </h3>
                  <p className="text-xs font-mono text-blue-700 dark:text-blue-400">
                    {rejectTarget.applicationId}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => setRejectTarget(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
              <p>
                <span className="text-slate-500">{lang === 'bn' ? 'নাম:' : 'Applicant:'}</span>{' '}
                <strong className="text-slate-900 dark:text-white">{rejectTarget.fullName}</strong>
              </p>
              <p>
                <span className="text-slate-500">{lang === 'bn' ? 'মোবাইল:' : 'Mobile:'}</span>{' '}
                <span className="font-mono">{rejectTarget.mobile}</span>
              </p>
              <p>
                <span className="text-slate-500">{lang === 'bn' ? 'ইমেইল:' : 'Email:'}</span>{' '}
                <span>{rejectTarget.email || (lang === 'bn' ? 'দেওয়া হয়নি' : 'Not provided')}</span>
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reject-reason-input" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                {lang === 'bn' ? 'বাতিলের কারণ (আবশ্যক)' : 'Rejection Reason (required)'}
              </label>
              <textarea
                id="reject-reason-input"
                rows={3}
                maxLength={500}
                required
                value={rejectReason}
                onChange={(e) => {
                  setRejectReason(e.target.value);
                  if (rejectReasonError) setRejectReasonError('');
                }}
                placeholder={
                  lang === 'bn'
                    ? 'যেমন: অসম্পূর্ণ তথ্য বা ভুল মোবাইল নম্বর প্রদান করা হয়েছে।'
                    : 'e.g., Incomplete information or eligibility criteria not met.'
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
              {rejectReasonError && (
                <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{rejectReasonError}</p>
              )}
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isValidApplicantEmail(rejectTarget.email)
                  ? lang === 'bn'
                    ? 'এই কারণটি আবেদনকারীর ইমেইলে পাঠানো হবে এবং সিদ্ধান্তটি স্থায়ীভাবে লক থাকবে।'
                    : 'This reason will be emailed to the applicant and the decision will be permanently locked.'
                  : lang === 'bn'
                    ? 'আবেদনকারীর ইমেইল না থাকায় কোনো ইমেইল পাঠানো হবে না, তবে কারণটি সংরক্ষিত থাকবে।'
                    : 'No email will be sent because no applicant email is provided, but the reason will be saved.'}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => setRejectTarget(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={actionBusy}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                {actionBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {lang === 'bn' ? 'Reject নিশ্চিত করুন' : 'Confirm Reject'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Form Editor Modal */}
      {showFormEditor && editingForm && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={saveFormConfig}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h2 className="text-lg font-bold">{lang === 'bn' ? 'ফর্ম কনফিগারেশন' : 'Form Configuration'}</h2>
              <button type="button" onClick={() => setShowFormEditor(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <label className="block text-xs font-semibold mb-1">Title (Bengali)</label>
                <input required value={editingForm.titleBn} onChange={(e) => setEditingForm({ ...editingForm, titleBn: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Title (English)</label>
                <input required value={editingForm.titleEn} onChange={(e) => setEditingForm({ ...editingForm, titleEn: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Category</label>
                <select value={editingForm.categoryId} onChange={(e) => setEditingForm({ ...editingForm, categoryId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                  {adminCategories.map((c, idx) => (
                    <option key={c.id || `edit-cat-${idx}`} value={c.id}>{c.nameEn || c.nameBn || c.id}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Deadline</label>
                <input value={editingForm.deadline} onChange={(e) => setEditingForm({ ...editingForm, deadline: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Description (Bengali)</label>
                <textarea rows={2} value={editingForm.descriptionBn} onChange={(e) => setEditingForm({ ...editingForm, descriptionBn: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Description (English)</label>
                <textarea rows={2} value={editingForm.descriptionEn} onChange={(e) => setEditingForm({ ...editingForm, descriptionEn: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold">{lang === 'bn' ? 'সক্রিয় ফিল্ডসমূহ নির্বাচন করুন' : 'Enabled Fields'}</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                {ALL_STANDARD_FIELDS.map((sf) => {
                  const isOn = editingForm.enabledFields.includes(sf.key);
                  return (
                    <label key={sf.key} className="flex items-center gap-2 p-2 rounded border border-slate-200 dark:border-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isOn}
                        onChange={() => {
                          const next = isOn
                            ? editingForm.enabledFields.filter((k) => k !== sf.key)
                            : [...editingForm.enabledFields, sf.key];
                          setEditingForm({ ...editingForm, enabledFields: next });
                        }}
                      />
                      <span>{lang === 'bn' ? sf.bn : sf.en}</span>
                    </label>
                  );
                })}
              </div>
            </div>
            <div className="flex items-center gap-5 text-xs">
              <label className="flex items-center gap-2"><input type="checkbox" checked={editingForm.popular} onChange={(e) => setEditingForm({ ...editingForm, popular: e.target.checked })} /> Popular</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={editingForm.active} onChange={(e) => setEditingForm({ ...editingForm, active: e.target.checked })} /> Active</label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowFormEditor(false)} className="px-4 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer">Cancel</button>
              <button type="submit" disabled={actionBusy} className="px-5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer">Save Form</button>
            </div>
          </form>
        </div>
      )}

      {/* Category Editor Modal */}
      {catDraft && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form onSubmit={saveCategory} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 space-y-4">
            <h2 className="text-lg font-bold">{lang === 'bn' ? 'ক্যাটাগরি সম্পাদনা' : 'Edit Category'}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input required placeholder="Name (Bengali)" value={catDraft.nameBn} onChange={(e) => setCatDraft({ ...catDraft, nameBn: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              <input required placeholder="Name (English)" value={catDraft.nameEn} onChange={(e) => setCatDraft({ ...catDraft, nameEn: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              <input type="number" placeholder="Order" value={catDraft.order} onChange={(e) => setCatDraft({ ...catDraft, order: Number(e.target.value) })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={catDraft.active} onChange={(e) => setCatDraft({ ...catDraft, active: e.target.checked })} /> Active</label>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCatDraft(null)} className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg cursor-pointer">Cancel</button>
              <button type="submit" disabled={actionBusy} className="px-5 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg cursor-pointer">Save</button>
            </div>
          </form>
        </div>
      )}

      {/* Notice Editor Modal */}
      {noticeDraft && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form onSubmit={saveNotice} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 space-y-4">
            <h2 className="text-lg font-bold">{lang === 'bn' ? 'নোটিশ সম্পাদনা' : 'Edit Notice'}</h2>
            <div className="space-y-3 text-sm">
              <input required placeholder="Title (Bengali)" value={noticeDraft.titleBn} onChange={(e) => setNoticeDraft({ ...noticeDraft, titleBn: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              <input required placeholder="Title (English)" value={noticeDraft.titleEn} onChange={(e) => setNoticeDraft({ ...noticeDraft, titleEn: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              <textarea required rows={2} placeholder="Body (Bengali)" value={noticeDraft.bodyBn} onChange={(e) => setNoticeDraft({ ...noticeDraft, bodyBn: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              <textarea required rows={2} placeholder="Body (English)" value={noticeDraft.bodyEn} onChange={(e) => setNoticeDraft({ ...noticeDraft, bodyEn: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              <div className="flex items-center gap-4 text-xs">
                <label className="flex items-center gap-2"><input type="checkbox" checked={noticeDraft.important} onChange={(e) => setNoticeDraft({ ...noticeDraft, important: e.target.checked })} /> Important</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={noticeDraft.active} onChange={(e) => setNoticeDraft({ ...noticeDraft, active: e.target.checked })} /> Active</label>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setNoticeDraft(null)} className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg cursor-pointer">Cancel</button>
              <button type="submit" disabled={actionBusy} className="px-5 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg cursor-pointer">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
