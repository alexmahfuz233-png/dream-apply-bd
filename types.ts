export type Language = 'bn' | 'en';
export type ThemeMode = 'light' | 'dark';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export type ApplicationStatus =
  | 'received'
  | 'pending'
  | 'under_review'
  | 'approved'
  | 'rejected';

export type EmailDeliveryStatus =
  | 'pending'
  | 'sent'
  | 'failed'
  | 'not_configured';

export type StandardFieldKey =
  | 'fullName'
  | 'fatherName'
  | 'motherName'
  | 'mobile'
  | 'email'
  | 'dob'
  | 'gender'
  | 'division'
  | 'district'
  | 'address'
  | 'details';

export interface CustomFieldDef {
  key: string;
  labelBn: string;
  labelEn: string;
  placeholderBn?: string;
  placeholderEn?: string;
  type: 'text' | 'textarea' | 'select' | 'number' | 'url';
  options?: string[];
  required?: boolean;
}

export interface CategoryRecord {
  id: string;
  slug: string;
  nameBn: string;
  nameEn: string;
  descriptionBn: string;
  descriptionEn: string;
  icon: string;
  order: number;
  active: boolean;
}

export interface FormConfigRecord {
  id: string;
  categoryId: string;
  titleBn: string;
  titleEn: string;
  descriptionBn: string;
  descriptionEn: string;
  feeTextBn: string;
  feeTextEn: string;
  deadline: string;
  popular: boolean;
  active: boolean;
  enabledFields: StandardFieldKey[];
  requiredFields: StandardFieldKey[];
  customFields: CustomFieldDef[];
}

export interface ApplicationRecord {
  applicationId: string;
  formId: string;
  formTitleBn: string;
  formTitleEn: string;
  categoryId: string;
  fullName: string;
  fatherName?: string;
  motherName?: string;
  mobile: string;
  email?: string;
  dob?: string;
  gender?: string;
  address?: string;
  division?: string;
  district?: string;
  details?: string;
  customData?: Record<string, string>;
  acceptedTerms: boolean;
  status: ApplicationStatus;
  adminNoteBn?: string;
  adminNoteEn?: string;
  decidedAt?: { seconds: number; nanoseconds: number } | string;
  decidedBy?: string;
  decisionReason?: string;
  emailStatus: EmailDeliveryStatus;
  emailError?: string;
  createdAt?: { seconds: number; nanoseconds: number } | string;
  updatedAt?: { seconds: number; nanoseconds: number } | string;
}

export interface TrackingRecord {
  applicationId: string;
  formId: string;
  formTitleBn: string;
  formTitleEn: string;
  categoryId: string;
  maskedName: string;
  status: ApplicationStatus;
  statusNoteBn?: string;
  statusNoteEn?: string;
  decidedAt?: { seconds: number; nanoseconds: number } | string;
  decisionReason?: string;
  submittedAt?: { seconds: number; nanoseconds: number } | string;
  updatedAt?: { seconds: number; nanoseconds: number } | string;
}

export interface NoticeRecord {
  id: string;
  titleBn: string;
  titleEn: string;
  bodyBn: string;
  bodyEn: string;
  category: string;
  important: boolean;
  active: boolean;
  publishedAt?: { seconds: number; nanoseconds: number } | string;
  updatedAt?: { seconds: number; nanoseconds: number } | string;
}

export interface AdminSettingRecord {
  adminEmail: string;
  sendApplicantConfirmation: boolean;
  siteName?: string;
}

export interface PublicSettingRecord {
  siteName: string;
  taglineBn?: string;
  taglineEn?: string;
  supportPhone?: string;
  officeAddressBn?: string;
  officeAddressEn?: string;
}

export interface NotificationLogRecord {
  id: string;
  applicationId: string;
  type: 'submission' | 'email_sent' | 'email_failed' | 'status_change';
  messageBn: string;
  messageEn: string;
  read: boolean;
  createdAt?: { seconds: number; nanoseconds: number } | string;
}

export interface AdminUserRecord {
  uid: string;
  email: string;
  role: 'admin' | 'super_admin';
  isActive?: boolean;
  createdAt?: { seconds: number; nanoseconds: number } | string;
}

export interface UserProfileRecord {
  uid: string;
  displayName?: string;
  email?: string;
  updatedAt?: { seconds: number; nanoseconds: number } | string;
}

export type PageRoute =
  | { page: 'home' }
  | { page: 'forms'; categoryId?: string; search?: string }
  | { page: 'category'; categoryId: string }
  | { page: 'apply'; formId: string }
  | { page: 'tracking'; initialId?: string }
  | { page: 'about' }
  | { page: 'contact' }
  | { page: 'privacy' }
  | { page: 'terms' }
  | { page: 'admin' };
