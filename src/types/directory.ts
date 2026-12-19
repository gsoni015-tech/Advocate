import type { Timestamp } from 'firebase/firestore';
import type { Advocate } from '../data/types';

export interface ApprovedNumberDoc {
  advocateId: string;
  advocateName: string;
  phone: string;
  altPhone?: string;
  barCode?: string;
  verifiedByUid: string;
  verifiedAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type RequestStatus = 'pending' | 'approved' | 'rejected';

export interface PhoneRequestDoc {
  id: string;
  advocateId: string;
  advocateName: string;
  currentPhone: string;
  requestedPhone: string;
  barCodeNote?: string;
  relationNote?: string;
  status: RequestStatus;
  submittedByUid: string;
  submittedByName: string;
  submittedByEmail: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  reviewedByUid?: string;
  reviewNote?: string;
}

export interface MergedAdvocate extends Advocate {
  isVerifiedUpdate: boolean;
  hasPendingRequest: boolean;
  searchDevanagari: string;
  searchRoman: string;
  searchPhonetic: string;
  searchDigits: string;
  searchMeta: string;
}

export type ActiveTab = 'all' | 'with-phone' | 'missing' | 'favorites' | 'requests' | 'admin';
