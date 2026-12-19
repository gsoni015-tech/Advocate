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
    <article className="group bg-white border border-slate-200 rounded-xl px-3.5 py-3 flex flex-col justify-between gap-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-slate-300">
      <div className="space-y-1">
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => onOpenDetails(advocate)}
            className="text-left flex-1 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4A] rounded-lg"
          >
            <h2 className="text-[16px] font-bold text-slate-900 leading-snug group-hover:text-[#1B2A4A] transition-colors">
              <span className="font-mono tabular-nums text-xs font-semibold text-slate-400 mr-1.5">
                {advocate.id}.
              </span>
              {advocate.name}
            </h2>
            {(advocate.barCode || advocate.isVerifiedUpdate || advocate.address) && (
              <p className="mt-0.5 text-xs text-slate-500 truncate">
                {advocate.isVerifiedUpdate && (
                  <span className="inline-flex items-center gap-1 text-[#0D7A5F] font-semibold mr-2">
                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                    सत्यापित
                  </span>
                )}
                {advocate.barCode && (
                  <span className="font-mono tabular-nums mr-1.5">
                    {advocate.barCode}
                    {advocate.address ? ' ·' : ''}
                  </span>
                )}
                {advocate.address}
              </p>
            )}
          </button>

          <button
            type="button"
            onClick={() => onToggleFavorite(advocate.id)}
            aria-label={isFavorite ? 'पसंदीदा से हटाएँ' : 'पसंदीदा में जोड़ें'}
            className="shrink-0 -mr-2 -mt-1.5 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-amber-600 hover:bg-slate-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4A]"
          >
            <Star
              className={`w-4 h-4 ${isFavorite ? 'fill-amber-500 text-amber-500' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>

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
          <p className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800">
            <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            नंबर सत्यापन हेतु लंबित
          </p>
        )}
      </div>

      <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-3">
        {hasPhone ? (
          <>
            <a
              href={cleanTelHref(advocate.phone)}
              onClick={() => onCallLog(advocate)}
              className="text-left min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A5F] rounded-md"
            >
              <span className="block font-mono tabular-nums text-[19px] font-bold tracking-wide text-slate-900 leading-tight">
                {formatPhoneDisplay(advocate.phone)}
              </span>
              {advocate.altPhone && (
                <span className="block font-mono tabular-nums text-[11px] text-slate-500 mt-0.5 truncate">
                  अन्य: {advocate.altPhone}
                </span>
              )}
            </a>

            <a
              href={cleanTelHref(advocate.phone)}
              onClick={() => onCallLog(advocate)}
              aria-label={`${advocate.name} को कॉल करें`}
              className="shrink-0 inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[#0D7A5F] hover:bg-[#095C47] active:scale-[0.98] text-white text-sm font-semibold transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#0D7A5F]"
            >
              <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>कॉल करें</span>
            </a>
          </>
        ) : (
          <>
            <span className="text-sm font-medium text-slate-400">मोबाइल नंबर खाली</span>

            <button
              type="button"
              onClick={() => onRequestAddNumber(advocate)}
              className="shrink-0 inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 rounded-xl bg-[#1B2A4A] hover:bg-[#131E36] active:scale-[0.98] text-white text-sm font-semibold transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#1B2A4A]"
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
