import { useState } from 'react';
import type { User } from 'firebase/auth';
import { doc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { CheckCircle2, Phone, ShieldCheck, XCircle } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { PhoneRequestDoc, RequestStatus } from '../types/directory';
import { cleanTelHref, formatPhoneDisplay } from '../utils/transliterate';

interface AdminPanelProps {
  adminUser: User;
  requests: PhoneRequestDoc[];
  loading: boolean;
  onActionDone: (message: string) => void;
}

export function AdminPanel({ adminUser, requests, loading, onActionDone }: AdminPanelProps) {
  const [filter, setFilter] = useState<RequestStatus>('pending');
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const counts = {
    pending: requests.filter((r) => r.status === 'pending').length,
    approved: requests.filter((r) => r.status === 'approved').length,
    rejected: requests.filter((r) => r.status === 'rejected').length,
  };

  const visibleRequests = requests.filter((r) => r.status === filter);

  const handleApprove = async (req: PhoneRequestDoc) => {
    setActionError(null);
    setBusyId(req.id);
    try {
      const batch = writeBatch(db);
      const approvedRef = doc(db, 'approved_numbers', req.advocateId);
      const reqRef = doc(db, 'phone_requests', req.id);
      const note = (reviewNotes[req.id] ?? '').trim().slice(0, 200);

      batch.set(approvedRef, {
        advocateId: req.advocateId,
        advocateName: req.advocateName.slice(0, 150),
        phone: req.requestedPhone,
        ...(req.barCodeNote ? { barCode: req.barCodeNote.slice(0, 40) } : {}),
        verifiedByUid: adminUser.uid,
        verifiedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.update(reqRef, {
        status: 'approved',
        reviewedByUid: adminUser.uid,
        ...(note ? { reviewNote: note } : {}),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      onActionDone(
        `${req.advocateName} का नंबर ${formatPhoneDisplay(req.requestedPhone)} सत्यापित कर सूची में जोड़ दिया गया।`
      );
    } catch (err) {
      setActionError('स्वीकृति सेव नहीं हो सकी। कृपया पुनः प्रयास करें।');
      handleFirestoreError(err, OperationType.WRITE, `phone_requests/${req.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (req: PhoneRequestDoc) => {
    setActionError(null);
    setBusyId(req.id);
    try {
      const reqRef = doc(db, 'phone_requests', req.id);
      const note = (reviewNotes[req.id] ?? '').trim().slice(0, 200);
      await updateDoc(reqRef, {
        status: 'rejected',
        reviewedByUid: adminUser.uid,
        ...(note ? { reviewNote: note } : {}),
        updatedAt: serverTimestamp(),
      });
      onActionDone(`${req.advocateName} के अनुरोध को अस्वीकार कर दिया गया।`);
    } catch (err) {
      setActionError('अस्वीकृति सेव नहीं हो सकी। कृपया पुनः प्रयास करें।');
      handleFirestoreError(err, OperationType.UPDATE, `phone_requests/${req.id}`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="space-y-5">
      <div className="bg-white border border-slate-200/90 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[#1B2A4A]">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            <h2 className="text-lg font-bold">एडमिन सत्यापन पैनल</h2>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            किसी भी नंबर को स्वीकृत करने से पहले कॉल बटन से जाँच लें कि वह नंबर उसी अधिवक्ता का है।
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start sm:self-center">
          {(
            [
              { key: 'pending', label: `लंबित (${counts.pending})` },
              { key: 'approved', label: `स्वीकृत (${counts.approved})` },
              { key: 'rejected', label: `अस्वीकृत (${counts.rejected})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`min-h-[40px] px-3 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.key
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {actionError && (
        <p className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3">
          {actionError}
        </p>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
          अनुरोध लोड हो रहे हैं...
        </div>
      ) : visibleRequests.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-1">
          <p className="text-base font-semibold text-slate-800">
            {filter === 'pending'
              ? 'कोई लंबित अनुरोध नहीं है'
              : filter === 'approved'
                ? 'अभी कोई स्वीकृत अनुरोध नहीं है'
                : 'अभी कोई अस्वीकृत अनुरोध नहीं है'}
          </p>
          <p className="text-sm text-slate-500">
            जब कोई उपयोगकर्ता नया नंबर भेजेगा, तो वह जाँच के लिए यहाँ दिखाई देगा।
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visibleRequests.map((req) => {
            const submittedAt = req.createdAt?.toDate
              ? req.createdAt.toDate().toLocaleDateString('hi-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })
              : 'अभी';

            return (
              <article
                key={req.id}
                className="bg-white border border-slate-200/90 rounded-2xl p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-mono tabular-nums text-slate-500">
                      क्र. {req.advocateId} · {submittedAt}
                    </div>
                    <h3 className="mt-0.5 text-lg font-bold text-slate-900">{req.advocateName}</h3>
                  </div>
                  <span
                    className={`text-xs font-semibold whitespace-nowrap ${
                      req.status === 'approved'
                        ? 'text-[#0D7A5F]'
                        : req.status === 'rejected'
                          ? 'text-rose-700'
                          : 'text-amber-800'
                    }`}
                  >
                    {req.status === 'approved'
                      ? 'स्वीकृत'
                      : req.status === 'rejected'
                        ? 'अस्वीकृत'
                        : 'जाँच लंबित'}
                  </span>
                </div>

                {/* Number verification strip */}
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="block text-xs text-slate-500">
                      {req.currentPhone
                        ? `पुराना नंबर: ${formatPhoneDisplay(req.currentPhone)}`
                        : 'पुराना नंबर: खाली'}
                    </span>
                    <span className="block font-mono tabular-nums text-xl font-bold text-slate-900 mt-0.5">
                      {formatPhoneDisplay(req.requestedPhone)}
                    </span>
                  </div>
                  <a
                    href={cleanTelHref(req.requestedPhone)}
                    className="shrink-0 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-xl bg-[#0D7A5F] hover:bg-[#095C47] text-white text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    <Phone className="w-4 h-4" aria-hidden="true" />
                    <span>कॉल कर जाँचें</span>
                  </a>
                </div>

                {/* Submitter details */}
                <div className="space-y-1 text-sm text-slate-700">
                  <p>
                    <span className="text-slate-500">भेजने वाला: </span>
                    <span className="font-semibold">{req.submittedByName || 'अनाम'}</span>{' '}
                    <span className="text-xs text-slate-500">({req.submittedByEmail})</span>
                  </p>
                  {req.barCodeNote && (
                    <p>
                      <span className="text-slate-500">बार कोड / जानकारी: </span>
                      {req.barCodeNote}
                    </p>
                  )}
                  {req.relationNote && (
                    <p>
                      <span className="text-slate-500">टिप्पणी: </span>
                      {req.relationNote}
                    </p>
                  )}
                  {req.reviewNote && req.status !== 'pending' && (
                    <p className="text-xs text-slate-600 pt-1">
                      <span className="font-semibold">एडमिन नोट: </span>
                      {req.reviewNote}
                    </p>
                  )}
                </div>

                {req.status === 'pending' && (
                  <div className="space-y-3 pt-2 border-t border-slate-100">
                    <input
                      type="text"
                      placeholder="एडमिन सत्यापन टिप्पणी (ऐच्छिक)"
                      value={reviewNotes[req.id] ?? ''}
                      onChange={(e) =>
                        setReviewNotes((prev) => ({ ...prev, [req.id]: e.target.value }))
                      }
                      maxLength={200}
                      className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1B2A4A]"
                    />
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => void handleReject(req)}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-sm font-semibold transition-colors disabled:opacity-60"
                      >
                        <XCircle className="w-4 h-4" aria-hidden="true" />
                        <span>अस्वीकार</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => void handleApprove(req)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-[#1B2A4A] hover:bg-[#131E36] text-white text-sm font-semibold transition-colors disabled:opacity-60"
                      >
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        <span>{busyId === req.id ? 'अपडेट हो रहा...' : 'सत्यापित कर जोड़ें'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
