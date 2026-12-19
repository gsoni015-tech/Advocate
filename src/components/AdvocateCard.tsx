import { Phone, Plus, Star, CheckCircle2, Clock } from 'lucide-react';
import type { MergedAdvocate } from '../types/directory';
import { cleanTelHref, formatPhoneDisplay } from '../utils/transliterate';

interface AdvocateCardProps {
  advocate: MergedAdvocate;
  isFavorite: boolean;
  onToggleFavorite: (id: number) => void;
  onOpenDetails: (advocate: MergedAdvocate) => void;
  onRequestAddNumber: (advocate: MergedAdvocate) => void;
  onCallLog: (advocate: MergedAdvocate) => void;
}

export function AdvocateCard({
  advocate,
  isFavorite,
  onToggleFavorite,
  onOpenDetails,
  onRequestAddNumber,
  onCallLog,
}: AdvocateCardProps) {
  const hasPhone = advocate.phone.trim().length > 0;
  const isInactiveNote =
    advocate.note &&
    (advocate.note.includes('निधन') ||
      advocate.note.includes('फौत') ||
      advocate.note.includes('समाप्त') ||
      advocate.note.toLowerCase().includes('suspension'));

  return (
    <article className="group bg-white border border-slate-200/90 rounded-2xl p-4 flex flex-col justify-between gap-3 transition-colors hover:border-slate-300">
      <div className="space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => onOpenDetails(advocate)}
            className="text-left flex-1 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4A] rounded-lg"
          >
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 font-mono tabular-nums">
              <span>क्र. {advocate.id}</span>
              {advocate.barCode && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{advocate.barCode}</span>
                </>
              )}
              {advocate.isVerifiedUpdate && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-sans text-[#0D7A5F] font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    सत्यापित
                  </span>
                </>
              )}
            </div>
            <h2 className="mt-1 text-[17px] font-bold text-slate-900 leading-snug group-hover:text-[#1B2A4A] transition-colors">
              {advocate.name}
            </h2>
          </button>

          <button
            type="button"
            onClick={() => onToggleFavorite(advocate.id)}
            aria-label={isFavorite ? 'पसंदीदा से हटाएँ' : 'पसंदीदा में जोड़ें'}
            className="shrink-0 -mr-2 -mt-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-amber-600 hover:bg-slate-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4A]"
          >
            <Star
              className={`w-5 h-5 ${isFavorite ? 'fill-amber-500 text-amber-500' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>

        {advocate.address && (
          <p className="text-[13px] text-slate-600 line-clamp-1 leading-relaxed">
            {advocate.address}
          </p>
        )}

        {advocate.note && (
          <p
            className={`text-xs leading-snug ${
              isInactiveNote ? 'text-rose-700 font-semibold' : 'text-amber-800'
            }`}
          >
            सूचना: {advocate.note}
          </p>
        )}

        {advocate.hasPendingRequest && (
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800">
            <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            नंबर सत्यापन हेतु एडमिन के पास लंबित
          </p>
        )}
      </div>

      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
        {hasPhone ? (
          <>
            <button
              type="button"
              onClick={() => onOpenDetails(advocate)}
              className="text-left min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4A] rounded-lg"
            >
              <span className="block font-mono tabular-nums text-[17px] font-semibold tracking-tight text-slate-900">
                {formatPhoneDisplay(advocate.phone)}
              </span>
              {advocate.altPhone && (
                <span className="block font-mono tabular-nums text-xs text-slate-500 mt-0.5 truncate">
                  अन्य: {advocate.altPhone}
                </span>
              )}
            </button>

            <a
              href={cleanTelHref(advocate.phone)}
              onClick={() => onCallLog(advocate)}
              aria-label={`${advocate.name} को कॉल करें`}
              className="shrink-0 inline-flex items-center justify-center gap-2 min-h-[44px] min-w-[44px] px-4 rounded-xl bg-[#0D7A5F] hover:bg-[#095C47] active:scale-[0.98] text-white text-sm font-semibold transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#0D7A5F]"
            >
              <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>कॉल</span>
            </a>
          </>
        ) : (
          <>
            <div className="min-w-0">
              <span className="block text-sm text-slate-500">नंबर उपलब्ध नहीं</span>
            </div>

            <button
              type="button"
              onClick={() => onRequestAddNumber(advocate)}
              className="shrink-0 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-[#1B2A4A] hover:bg-[#131E36] active:scale-[0.98] text-white text-sm font-semibold transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#1B2A4A]"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>नंबर जोड़ें</span>
            </button>
          </>
        )}
      </div>
    </article>
  );
}
