import { useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { addDoc, collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { CheckCircle2, LogIn, ShieldCheck, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { MergedAdvocate } from '../types/directory';
import { formatPhoneDisplay, isValidIndianMobile } from '../utils/transliterate';

interface AddNumberModalProps {
  advocate: MergedAdvocate | null;
  user: User | null;
  isAdmin: boolean;
  signingIn: boolean;
  onSignIn: () => Promise<User | null>;
  onClose: () => void;
  onSubmitted: (message: string) => void;
}

export function AddNumberModal({
  advocate,
  user,
  isAdmin,
  signingIn,
  onSignIn,
  onClose,
  onSubmitted,
}: AddNumberModalProps) {
  const [phoneInput, setPhoneInput] = useState('');
  const [barCodeNote, setBarCodeNote] = useState(advocate?.barCode ?? '');
  const [relationNote, setRelationNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);

  if (!advocate) return null;

  const isBlank = advocate.phone.trim().length === 0;
  const cleanedDigits = phoneInput.replace(/\D/g, '').slice(0, 10);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!user || !user.emailVerified) {
      setFormError('कृपया पहले सत्यापित Google खाते से लॉगिन करें।');
      return;
    }

    if (!isValidIndianMobile(cleanedDigits)) {
      setFormError('कृपया सही 10 अंकों का भारतीय मोबाइल नंबर दर्ज करें (6, 7, 8 या 9 से शुरू)।');
      return;
    }

    setSubmitting(true);
    try {
      const advocateIdStr = String(advocate.id);

      if (isAdmin) {
        // Admin directly verifies and publishes to approved_numbers
        const approvedRef = doc(db, 'approved_numbers', advocateIdStr);
        try {
          await setDoc(approvedRef, {
            advocateId: advocateIdStr,
            advocateName: advocate.name.slice(0, 150),
            phone: cleanedDigits,
            ...(advocate.altPhone ? { altPhone: advocate.altPhone.slice(0, 20) } : {}),
            ...(barCodeNote.trim() ? { barCode: barCodeNote.trim().slice(0, 40) } : {}),
            verifiedByUid: user.uid,
            verifiedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `approved_numbers/${advocateIdStr}`);
        }
        const msg = `${advocate.name} का नंबर ${formatPhoneDisplay(cleanedDigits)} सत्यापित कर लाइव कर दिया गया।`;
        setDoneMessage(msg);
        onSubmitted(msg);
      } else {
        // Regular verified user submits pending request for admin review
        const payload = {
          advocateId: advocateIdStr,
          advocateName: advocate.name.slice(0, 150),
          currentPhone: advocate.phone.slice(0, 20),
          requestedPhone: cleanedDigits,
          ...(barCodeNote.trim() ? { barCodeNote: barCodeNote.trim().slice(0, 80) } : {}),
          ...(relationNote.trim() ? { relationNote: relationNote.trim().slice(0, 200) } : {}),
          status: 'pending',
          submittedByUid: user.uid,
          submittedByName: (user.displayName ?? '').slice(0, 120),
          submittedByEmail: (user.email ?? '').slice(0, 150),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        try {
          await addDoc(collection(db, 'phone_requests'), payload);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'phone_requests');
        }
        const msg = 'आपका अनुरोध सुरक्षित रूप से एडमिन के पास भेज दिया गया है। सत्यापन के बाद नंबर सभी को दिखेगा।';
        setDoneMessage(msg);
        onSubmitted(msg);
      }
    } catch {
      setFormError('अनुरोध सेव नहीं हो सका। कृपया पुनः प्रयास करें।');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-number-title"
    >
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl max-h-[92vh] overflow-y-auto shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300" />
        </div>

        <div className="px-5 pt-4 pb-6 sm:p-6 space-y-5 pb-safe">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-mono tabular-nums text-slate-500">क्र. {advocate.id}</p>
              <h2 id="add-number-title" className="text-lg font-bold text-slate-900 mt-0.5">
                {isAdmin
                  ? isBlank
                    ? 'सीधे नंबर जोड़ें (एडमिन)'
                    : 'नंबर अपडेट करें (एडमिन)'
                  : isBlank
                    ? 'मोबाइल नंबर जोड़ने का अनुरोध'
                    : 'मोबाइल नंबर सुधार का अनुरोध'}
              </h2>
              <p className="text-sm font-semibold text-[#1B2A4A] mt-1">{advocate.name}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="बंद करें"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {doneMessage ? (
            <div className="space-y-4 py-3 text-center">
              <CheckCircle2 className="w-12 h-12 text-[#0D7A5F] mx-auto" />
              <p className="text-sm text-slate-700 leading-relaxed">{doneMessage}</p>
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[46px] rounded-xl bg-[#1B2A4A] text-white text-sm font-semibold hover:bg-[#131E36] transition-colors"
              >
                ठीक है
              </button>
            </div>
          ) : !user ? (
            <div className="space-y-4 bg-slate-50 border border-slate-200 rounded-2xl p-5">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[#1B2A4A] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-slate-900">सुरक्षा जाँच आवश्यक है</p>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    कोई भी अनजान व्यक्ति गलत नंबर न जोड़ सके, इसके लिए पहले Google से लॉगिन करें। आपका नंबर सीधे लाइव नहीं होगा—एडमिन द्वारा सत्यापित करने के बाद ही प्रकाशित होगा।
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void onSignIn()}
                disabled={signingIn}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-xl bg-[#1B2A4A] hover:bg-[#131E36] text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                <LogIn className="w-4 h-4" />
                <span>{signingIn ? 'लॉगिन हो रहा है...' : 'Google से लॉगिन करें'}</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {!isBlank && (
                <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2.5">
                  वर्तमान दर्ज नंबर:{' '}
                  <span className="font-mono font-semibold text-slate-900">
                    {formatPhoneDisplay(advocate.phone)}
                  </span>
                </div>
              )}

              <div>
                <label
                  htmlFor="req-phone-input"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  मोबाइल नंबर (10 अंक) *
                </label>
                <input
                  id="req-phone-input"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  placeholder="उदा. 9826012345"
                  value={cleanedDigits}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  maxLength={10}
                  required
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 bg-white font-mono text-lg tracking-wider text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1B2A4A] focus:border-[#1B2A4A]"
                />
              </div>

              <div>
                <label
                  htmlFor="req-barcode-input"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  बार कोड / एनरोलमेंट नंबर (ऐच्छिक)
                </label>
                <input
                  id="req-barcode-input"
                  type="text"
                  placeholder="उदा. 1537/02 या पहचान हेतु विवरण"
                  value={barCodeNote}
                  onChange={(e) => setBarCodeNote(e.target.value)}
                  maxLength={80}
                  className="w-full min-h-[46px] px-4 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1B2A4A] focus:border-[#1B2A4A]"
                />
              </div>

              {!isAdmin && (
                <div>
                  <label
                    htmlFor="req-relation-input"
                    className="block text-sm font-semibold text-slate-800 mb-1.5"
                  >
                    आपका संबंध / सत्यापन टिप्पणी (ऐच्छिक)
                  </label>
                  <textarea
                    id="req-relation-input"
                    rows={2}
                    placeholder="उदा. स्वयं अधिवक्ता हूँ / चेंबर सहकर्मी / परिवार के सदस्य"
                    value={relationNote}
                    onChange={(e) => setRelationNote(e.target.value)}
                    maxLength={200}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1B2A4A] focus:border-[#1B2A4A] resize-none"
                  />
                </div>
              )}

              <p className="text-xs text-slate-500 leading-relaxed">
                {isAdmin
                  ? 'आप एडमिन के रूप में लॉगिन हैं। सेव करते ही यह नंबर सत्यापित होकर सभी को दिखाई देने लगेगा।'
                  : `अनुरोध आपके खाते (${user.email}) के साथ एडमिन को भेजा जाएगा। केवल एडमिन सत्यापन के बाद ही यह नंबर सूची में जुड़ेगा।`}
              </p>

              {formError && (
                <p className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
                  {formError}
                </p>
              )}

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[46px] px-5 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 min-h-[46px] px-5 rounded-xl bg-[#1B2A4A] hover:bg-[#131E36] text-white text-sm font-semibold transition-colors disabled:opacity-60"
                >
                  {submitting
                    ? 'सेव हो रहा है...'
                    : isAdmin
                      ? 'सत्यापित कर लाइव करें'
                      : 'सत्यापन हेतु भेजें'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
