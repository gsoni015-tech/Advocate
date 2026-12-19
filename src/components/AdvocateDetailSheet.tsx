import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  MapPin,
  Phone,
  Plus,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import type { MergedAdvocate } from '../types/directory';
import { cleanTelHref, formatPhoneDisplay } from '../utils/transliterate';

interface AdvocateDetailSheetProps {
  advocate: MergedAdvocate | null;
  isFavorite: boolean;
  isAdmin: boolean;
  onClose: () => void;
  onToggleFavorite: (id: number) => void;
  onRequestAddOrEdit: (advocate: MergedAdvocate) => void;
  onCallLog: (advocate: MergedAdvocate) => void;
}

export function AdvocateDetailSheet({
  advocate,
  isFavorite,
  isAdmin,
  onClose,
  onToggleFavorite,
  onRequestAddOrEdit,
  onCallLog,
}: AdvocateDetailSheetProps) {
  const [copiedPhone, setCopiedPhone] = useState<string | null>(null);

  if (!advocate) return null;

  const hasPhone = advocate.phone.trim().length > 0;

  const handleCopy = async (num: string) => {
    try {
      await navigator.clipboard.writeText(num);
      setCopiedPhone(num);
      setTimeout(() => setCopiedPhone(null), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-advocate-name"
    >
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl max-h-[90vh] overflow-y-auto shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle on mobile */}
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300" />
        </div>

        <div className="px-5 pt-4 pb-5 sm:p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono tabular-nums text-slate-500">
                <span>क्र. {advocate.id}</span>
                {advocate.barCode && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>बार कोड: {advocate.barCode}</span>
                  </>
                )}
                {advocate.isVerifiedUpdate && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-sans text-[#0D7A5F] font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      एडमिन सत्यापित
                    </span>
                  </>
                )}
              </div>
              <h2
                id="detail-advocate-name"
                className="mt-1.5 text-xl font-bold text-slate-900 leading-snug"
              >
                {advocate.name}
              </h2>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onToggleFavorite(advocate.id)}
                aria-label={isFavorite ? 'पसंदीदा से हटाएँ' : 'पसंदीदा में जोड़ें'}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 transition-colors"
              >
                <Star
                  className={`w-5 h-5 ${isFavorite ? 'fill-amber-500 text-amber-500' : ''}`}
                />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="बंद करें"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {advocate.note && (
            <div className="bg-amber-50 border border-amber-200/80 rounded-xl px-4 py-3 text-sm text-amber-900">
              <span className="font-semibold">सूचना: </span>
              {advocate.note}
            </div>
          )}

          {/* Primary Phone Section */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-500">मोबाइल नंबर</h3>
            {hasPhone ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3 bg-slate-50 border border-slate-200/80 rounded-xl px-4 py-3">
                  <span className="font-mono tabular-nums text-xl font-semibold text-slate-900">
                    {formatPhoneDisplay(advocate.phone)}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopy(advocate.phone)}
                      aria-label="नंबर कॉपी करें"
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 hover:bg-white hover:text-slate-900 transition-colors"
                    >
                      {copiedPhone === advocate.phone ? (
                        <Check className="w-4.5 h-4.5 text-[#0D7A5F]" />
                      ) : (
                        <Copy className="w-4.5 h-4.5" />
                      )}
                    </button>
                    <a
                      href={cleanTelHref(advocate.phone)}
                      onClick={() => onCallLog(advocate)}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#0D7A5F] hover:bg-[#095C47] text-white text-sm font-semibold transition-colors whitespace-nowrap"
                    >
                      <Phone className="w-4 h-4" aria-hidden="true" />
                      <span>कॉल करें</span>
                    </a>
                  </div>
                </div>

                {advocate.altPhone && (
                  <div className="flex items-center justify-between gap-3 bg-slate-50 border border-slate-200/80 rounded-xl px-4 py-2.5">
                    <div>
                      <span className="block text-xs text-slate-500">अन्य / लैंडलाइन नंबर</span>
                      <span className="font-mono tabular-nums text-base font-semibold text-slate-800">
                        {advocate.altPhone}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopy(advocate.altPhone!)}
                        aria-label="अन्य नंबर कॉपी करें"
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 hover:bg-white transition-colors"
                      >
                        {copiedPhone === advocate.altPhone ? (
                          <Check className="w-4 h-4 text-[#0D7A5F]" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                      <a
                        href={cleanTelHref(advocate.altPhone)}
                        onClick={() => onCallLog(advocate)}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-xl bg-white border border-slate-200 hover:border-slate-300 text-slate-800 text-sm font-semibold transition-colors whitespace-nowrap"
                      >
                        <Phone className="w-4 h-4 text-[#0D7A5F]" aria-hidden="true" />
                        <span>कॉल</span>
                      </a>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-slate-50 border border-dashed border-slate-300 rounded-xl p-4 text-center space-y-2">
                <p className="text-sm text-slate-600">इस अधिवक्ता का मोबाइल नंबर अभी दर्ज नहीं है।</p>
                <p className="text-xs text-slate-500">
                  सुरक्षा के लिए नया नंबर एडमिन सत्यापन के बाद ही सूची में जोड़ा जाएगा।
                </p>
              </div>
            )}
          </div>

          {/* Address Section */}
          {advocate.address && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold text-slate-500">स्थायी पता</h3>
              <p className="flex items-start gap-2 text-sm text-slate-700 leading-relaxed">
                <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{advocate.address}</span>
              </p>
            </div>
          )}

          {/* Bottom Action CTA */}
          <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row gap-2.5 pb-safe">
            <button
              type="button"
              onClick={() => {
                onClose();
                onRequestAddOrEdit(advocate);
              }}
              className="flex-1 inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-xl bg-[#1B2A4A] hover:bg-[#131E36] text-white text-sm font-semibold transition-colors"
            >
              {isAdmin ? (
                <>
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  <span>{hasPhone ? 'नंबर अपडेट करें (एडमिन)' : 'नंबर सत्यापित कर जोड़ें'}</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>{hasPhone ? 'नंबर सुधार का अनुरोध भेजें' : 'नंबर जोड़ने का अनुरोध भेजें'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
