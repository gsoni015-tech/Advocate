import { CheckCircle2, Clock, Trash2, XCircle } from 'lucide-react';
import { deleteDoc, doc } from 'firebase/firestore';
import { useState } from 'react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { PhoneRequestDoc } from '../types/directory';
import { formatPhoneDisplay } from '../utils/transliterate';

interface MyRequestsPanelProps {
  requests: PhoneRequestDoc[];
  loading: boolean;
  onDeleted: (message: string) => void;
}

export function MyRequestsPanel({ requests, loading, onDeleted }: MyRequestsPanelProps) {
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleCancel = async (req: PhoneRequestDoc) => {
    setBusyId(req.id);
    try {
      await deleteDoc(doc(db, 'phone_requests', req.id));
      onDeleted('आपका लंबित अनुरोध वापस ले लिया गया।');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `phone_requests/${req.id}`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="space-y-4">
      <div className="bg-white border border-slate-200/90 rounded-2xl p-5">
        <h2 className="text-lg font-bold text-slate-900">मेरे भेजे गए अनुरोध</h2>
        <p className="text-sm text-slate-600 mt-1">
          आपके द्वारा जोड़े गए नंबर एडमिन सत्यापन के बाद ही निर्देशिका में दिखते हैं।
        </p>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
          लोड हो रहा है...
        </div>
      ) : requests.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-1">
          <p className="text-base font-semibold text-slate-800">आपने अभी कोई अनुरोध नहीं भेजा है</p>
          <p className="text-sm text-slate-500">
            किसी भी बिना नंबर वाले अधिवक्ता कार्ड पर &ldquo;नंबर जोड़ें&rdquo; दबाकर अनुरोध भेजें।
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {requests.map((req) => (
            <article
              key={req.id}
              className="bg-white border border-slate-200/90 rounded-2xl p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-mono text-slate-500">क्र. {req.advocateId}</span>
                  <h3 className="text-base font-bold text-slate-900">{req.advocateName}</h3>
                </div>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap ${
                    req.status === 'approved'
                      ? 'text-[#0D7A5F]'
                      : req.status === 'rejected'
                        ? 'text-rose-700'
                        : 'text-amber-800'
                  }`}
                >
                  {req.status === 'approved' ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      स्वीकृत
                    </>
                  ) : req.status === 'rejected' ? (
                    <>
                      <XCircle className="w-3.5 h-3.5" />
                      अस्वीकृत
                    </>
                  ) : (
                    <>
                      <Clock className="w-3.5 h-3.5" />
                      लंबित
                    </>
                  )}
                </span>
              </div>

              <div className="font-mono tabular-nums text-lg font-semibold text-slate-900">
                {formatPhoneDisplay(req.requestedPhone)}
              </div>

              {req.reviewNote && (
                <p className="text-xs text-slate-600 bg-slate-50 rounded-lg px-3 py-2">
                  एडमिन टिप्पणी: {req.reviewNote}
                </p>
              )}

              {req.status === 'pending' && (
                <button
                  type="button"
                  disabled={busyId === req.id}
                  onClick={() => void handleCancel(req)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg text-xs font-semibold text-rose-700 hover:bg-rose-50 transition-colors disabled:opacity-60"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>अनुरोध वापस लें</span>
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
