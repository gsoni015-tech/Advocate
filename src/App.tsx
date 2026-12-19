import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  ClipboardList,
  LogIn,
  LogOut,
  Mic,
  MicOff,
  Phone,
  PhoneMissed,
  Search,
  ShieldCheck,
  Star,
  Users,
  X,
} from 'lucide-react';
import { ADVOCATES } from './data/advocates';
import { db, handleFirestoreError, OperationType } from './firebase';
import { useAuth } from './hooks/useAuth';
import { useVoiceSearch, type VoiceLang } from './hooks/useVoiceSearch';
import type {
  ActiveTab,
  ApprovedNumberDoc,
  MergedAdvocate,
  PhoneRequestDoc,
} from './types/directory';
import {
  cleanTelHref,
  convertDevanagariDigits,
  phoneticNormalize,
  transliterateDevanagari,
} from './utils/transliterate';
import { AdvocateCard } from './components/AdvocateCard';
import { AdvocateDetailSheet } from './components/AdvocateDetailSheet';
import { AddNumberModal } from './components/AddNumberModal';
import { AdminPanel } from './components/AdminPanel';
import { MyRequestsPanel } from './components/MyRequestsPanel';

const FAVORITES_KEY = 'damoh_adv_favorites_v1';
const RECENTS_KEY = 'damoh_adv_recents_v1';
const PAGE_SIZE = 48;

function loadNumberList(key: string): number[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

export default function App() {
  const { user, authReady, isAdmin, authError, signingIn, signIn, signOutUser, clearAuthError } =
    useAuth();

  const [activeTab, setActiveTab] = useState<ActiveTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [favorites, setFavorites] = useState<number[]>(() => loadNumberList(FAVORITES_KEY));
  const [recentIds, setRecentIds] = useState<number[]>(() => loadNumberList(RECENTS_KEY));

  // Firestore synced state
  const [approvedMap, setApprovedMap] = useState<Record<string, ApprovedNumberDoc>>({});
  const [requests, setRequests] = useState<PhoneRequestDoc[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(false);

  // Modals & toast
  const [detailAdvocate, setDetailAdvocate] = useState<MergedAdvocate | null>(null);
  const [addModalAdvocate, setAddModalAdvocate] = useState<MergedAdvocate | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  // Persist favorites and recents in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch {
      // Ignore storage quota issues
    }
  }, [favorites]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENTS_KEY, JSON.stringify(recentIds));
    } catch {
      // Ignore storage quota issues
    }
  }, [recentIds]);

  // Subscribe to public approved_numbers overrides (single bounded listener)
  useEffect(() => {
    const q = query(collection(db, 'approved_numbers'), limit(500));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const next: Record<string, ApprovedNumberDoc> = {};
        snap.forEach((docSnap) => {
          const data = docSnap.data() as ApprovedNumberDoc;
          next[docSnap.id] = data;
        });
        setApprovedMap(next);
      },
      (error) => {
        console.warn('Could not load approved_numbers overrides:', error.message);
      }
    );
    return unsubscribe;
  }, []);

  // Subscribe to phone_requests strictly scoped by role (admin vs regular user)
  const uid = user?.uid ?? null;
  const emailVerified = user?.emailVerified ?? false;
  useEffect(() => {
    if (!authReady || !uid || !emailVerified) {
      setRequests([]);
      setRequestsLoading(false);
      return;
    }

    setRequestsLoading(true);
    const reqQuery = isAdmin
      ? query(collection(db, 'phone_requests'), orderBy('createdAt', 'desc'), limit(100))
      : query(
          collection(db, 'phone_requests'),
          where('submittedByUid', '==', uid),
          limit(50)
        );

    const unsubscribe = onSnapshot(
      reqQuery,
      (snap) => {
        const list: PhoneRequestDoc[] = [];
        snap.forEach((d) => {
          list.push({ ...(d.data() as Omit<PhoneRequestDoc, 'id'>), id: d.id });
        });
        if (!isAdmin) {
          list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        }
        setRequests(list);
        setRequestsLoading(false);
      },
      (error) => {
        setRequestsLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'phone_requests');
      }
    );
    return unsubscribe;
  }, [authReady, uid, emailVerified, isAdmin]);

  // Pending IDs set for showing "लंबित" indicator on cards
  const pendingAdvocateIds = useMemo(() => {
    const set = new Set<string>();
    requests.forEach((r) => {
      if (r.status === 'pending') set.add(r.advocateId);
    });
    return set;
  }, [requests]);

  const pendingCount = useMemo(
    () => requests.filter((r) => r.status === 'pending').length,
    [requests]
  );

  // Merge bundled PDF records with admin-approved overrides + precompute search index
  const mergedAdvocates = useMemo<MergedAdvocate[]>(() => {
    return ADVOCATES.map((adv) => {
      const override = approvedMap[String(adv.id)];
      const phone = override ? override.phone : adv.phone;
      const altPhone = override?.altPhone ?? adv.altPhone;
      const barCode = override?.barCode ?? adv.barCode;

      const roman = transliterateDevanagari(`${adv.name} ${adv.address ?? ''}`).toLowerCase();
      const phonetic = phoneticNormalize(roman);
      const digits = `${phone} ${altPhone ?? ''} ${adv.id}`.replace(/\D/g, ' ');
      const meta = `${adv.id} ${barCode ?? ''} ${adv.address ?? ''} ${adv.note ?? ''}`.toLowerCase();

      return {
        ...adv,
        phone,
        altPhone,
        barCode,
        isVerifiedUpdate: Boolean(override),
        hasPendingRequest: pendingAdvocateIds.has(String(adv.id)),
        searchDevanagari: `${adv.name} ${adv.address ?? ''}`.toLowerCase(),
        searchRoman: roman,
        searchPhonetic: phonetic,
        searchDigits: digits,
        searchMeta: meta,
      };
    });
  }, [approvedMap, pendingAdvocateIds]);

  const stats = useMemo(() => {
    const total = mergedAdvocates.length;
    const withPhone = mergedAdvocates.filter((a) => a.phone.trim().length > 0).length;
    return {
      total,
      withPhone,
      missing: total - withPhone,
    };
  }, [mergedAdvocates]);

  const favoriteSet = useMemo(() => new Set(favorites), [favorites]);

  const recentAdvocates = useMemo(() => {
    const byId = new Map(mergedAdvocates.map((a) => [a.id, a]));
    return recentIds
      .map((id) => byId.get(id))
      .filter((a): a is MergedAdvocate => Boolean(a && a.phone))
      .slice(0, 6);
  }, [recentIds, mergedAdvocates]);

  // Reset pagination when query or tab changes
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [searchQuery, activeTab]);

  // Voice Search hook
  const voice = useVoiceSearch((transcript) => {
    setSearchQuery(transcript);
    if (activeTab === 'admin' || activeTab === 'requests') {
      setActiveTab('all');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // Ranked instant search
  const filteredAdvocates = useMemo(() => {
    let base = mergedAdvocates;
    if (activeTab === 'with-phone') {
      base = base.filter((a) => a.phone.trim().length > 0);
    } else if (activeTab === 'missing') {
      base = base.filter((a) => a.phone.trim().length === 0);
    } else if (activeTab === 'favorites') {
      base = base.filter((a) => favoriteSet.has(a.id));
    }

    const raw = convertDevanagariDigits(searchQuery.trim());
    if (!raw) return base;

    const qLower = raw.toLowerCase();
    const qDigits = raw.replace(/\D/g, '');
    const qRoman = transliterateDevanagari(raw).toLowerCase();
    const qPhonetic = phoneticNormalize(qRoman);
    const qTokens = qLower.split(/\s+/).filter(Boolean);
    const qPhoneticTokens = qPhonetic.split(/\s+/).filter(Boolean);

    const scored: { item: MergedAdvocate; score: number }[] = [];

    for (const adv of base) {
      let score = 0;

      // Exact serial number match
      if (String(adv.id) === qLower) {
        score = 100;
      }
      // Phone digit match
      else if (qDigits.length >= 3 && adv.searchDigits.includes(qDigits)) {
        score = adv.phone.startsWith(qDigits) ? 95 : 85;
      }
      // Direct Devanagari / barcode / address substring
      else if (adv.searchDevanagari.includes(qLower) || adv.searchMeta.includes(qLower)) {
        score = adv.name.toLowerCase().includes(qLower) ? 90 : 70;
      }
      // Multi-token Devanagari match (e.g. "राजेश जैन")
      else if (qTokens.length > 1 && qTokens.every((t) => adv.searchDevanagari.includes(t))) {
        score = 80;
      }
      // Roman transliteration match (e.g. "shrivastava", "vimal")
      else if (qRoman.length >= 2 && adv.searchRoman.includes(qRoman)) {
        score = 75;
      }
      // Phonetic multi-token fuzzy match (e.g. "srivastav jain", "patel damoh")
      else if (
        qPhoneticTokens.length >= 1 &&
        qPhoneticTokens.every((t) => t.length >= 2 && adv.searchPhonetic.includes(t))
      ) {
        score = 65;
      }

      if (score > 0) {
        scored.push({ item: adv, score });
      }
    }

    scored.sort((a, b) => b.score - a.score || a.item.id - b.item.id);
    return scored.map((s) => s.item);
  }, [mergedAdvocates, activeTab, searchQuery, favoriteSet]);

  const displayedAdvocates = useMemo(
    () => filteredAdvocates.slice(0, visibleCount),
    [filteredAdvocates, visibleCount]
  );

  const toggleFavorite = (id: number) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCallLog = (adv: MergedAdvocate) => {
    setRecentIds((prev) => [adv.id, ...prev.filter((id) => id !== adv.id)].slice(0, 10));
  };

  const handleSwitchVoiceLang = (nextLang: VoiceLang) => {
    voice.setLang(nextLang);
    if (voice.listening) {
      voice.start(nextLang);
    }
  };

  const isDirectoryTab =
    activeTab === 'all' ||
    activeTab === 'with-phone' ||
    activeTab === 'missing' ||
    activeTab === 'favorites';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Compact Sticky Top Bar — 48px mobile / 56px desktop */}
      <header className="sticky top-0 z-30 h-12 md:h-14 bg-white/95 backdrop-blur-md border-b border-slate-200/90">
        <div className="max-w-7xl mx-auto h-full px-3.5 sm:px-6 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Wordmark */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('all');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="text-[15px] sm:text-lg font-bold tracking-tight text-[#1B2A4A] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4A] rounded-lg"
          >
            दमोह अधिवक्ता
          </button>

          {/* Zone 2: Desktop Single-line Nav Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold">
            {(
              [
                { id: 'all', label: 'सभी' },
                { id: 'with-phone', label: 'नंबर उपलब्ध' },
                { id: 'missing', label: 'बिना नंबर' },
                { id: 'favorites', label: 'पसंदीदा' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                  activeTab === item.id
                    ? 'border-[#1B2A4A] text-[#1B2A4A]'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}

            {isAdmin ? (
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                  activeTab === 'admin'
                    ? 'border-[#1B2A4A] text-[#1B2A4A]'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {pendingCount > 0 ? `एडमिन (${pendingCount})` : 'एडमिन'}
              </button>
            ) : (
              user && (
                <button
                  type="button"
                  onClick={() => setActiveTab('requests')}
                  className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    activeTab === 'requests'
                      ? 'border-[#1B2A4A] text-[#1B2A4A]'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  मेरे अनुरोध
                </button>
              )
            )}
          </nav>

          {/* Zone 3: Single Primary Auth Action */}
          <div className="shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => {
                  void signOutUser();
                  if (activeTab === 'admin' || activeTab === 'requests') setActiveTab('all');
                }}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                {isAdmin && <ShieldCheck className="w-4 h-4 text-[#0D7A5F]" aria-hidden="true" />}
                <span className="max-w-[96px] sm:max-w-[140px] truncate">
                  {user.displayName?.split(' ')[0] || 'लॉगआउट'}
                </span>
                <LogOut className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signIn()}
                disabled={signingIn}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-[#1B2A4A] hover:bg-[#131E36] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>{signingIn ? 'लॉगिन...' : 'लॉगिन'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 pt-3 pb-24 md:pb-12 space-y-3">
        {authError && (
          <div className="flex items-center justify-between gap-3 bg-rose-50 border border-rose-200 rounded-xl px-4 py-2.5 text-sm text-rose-800">
            <span>{authError}</span>
            <button
              type="button"
              onClick={clearAuthError}
              aria-label="बंद करें"
              className="p-1 text-rose-700 hover:text-rose-900"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Directory Search & Voice Lookup */}
        {isDirectoryTab && (
          <section className="space-y-3">
            {/* Compact Heading + Live Counts on One Line */}
            <div className="flex items-baseline justify-between gap-2 px-0.5">
              <h1 className="text-base sm:text-xl font-bold text-slate-900 truncate">
                अधिवक्ता मोबाइल सूची
              </h1>
              <div className="flex items-center gap-1.5 text-xs sm:text-sm text-slate-600 font-medium tabular-nums whitespace-nowrap shrink-0">
                <span className="text-[#0D7A5F] font-semibold">{stats.withPhone} नंबर</span>
                <span aria-hidden="true">·</span>
                <span>{stats.missing} खाली</span>
              </div>
            </div>

            {/* Sticky Search Input + Prominent Voice Mic */}
            <div className="sticky top-12 md:top-14 z-20 -mx-3 sm:mx-0 px-3 sm:px-0 py-1.5 sm:py-0 bg-slate-50/95 backdrop-blur-sm sm:bg-transparent">
              <div className="bg-white border border-slate-300 rounded-xl shadow-sm focus-within:ring-2 focus-within:ring-[#1B2A4A] focus-within:border-[#1B2A4A] transition-shadow">
                <div className="flex items-center gap-1 pl-3 pr-1.5 min-h-[48px] sm:min-h-[52px]">
                  <Search className="w-4.5 h-4.5 text-slate-400 shrink-0" aria-hidden="true" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      if (window.scrollY > 40) {
                        window.scrollTo({ top: 0, behavior: 'auto' });
                      }
                    }}
                    placeholder="नाम, नंबर या बार कोड खोजें..."
                    aria-label="अधिवक्ता खोजें"
                    className="flex-1 min-w-0 bg-transparent text-[15px] sm:text-base text-slate-900 placeholder:text-slate-400 focus:outline-none py-2.5"
                  />

                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="खोज साफ़ करें"
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
                    >
                      <X className="w-4.5 h-4.5" />
                    </button>
                  )}

                <button
                  type="button"
                  onClick={() => (voice.listening ? voice.stop() : voice.start())}
                  aria-label={voice.listening ? 'आवाज़ सुनना बंद करें' : 'बोलकर खोजें'}
                  className={`shrink-0 inline-flex items-center justify-center gap-1.5 min-h-[38px] min-w-[38px] sm:min-h-[42px] px-2.5 sm:px-3.5 rounded-lg text-sm font-semibold transition-all active:scale-[0.97] ${
                    voice.listening
                      ? 'bg-rose-600 hover:bg-rose-700 text-white'
                      : 'bg-[#1B2A4A] hover:bg-[#131E36] text-white'
                  }`}
                >
                  {voice.listening ? (
                    <MicOff className="w-4.5 h-4.5" aria-hidden="true" />
                  ) : (
                    <Mic className="w-4.5 h-4.5" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">
                    {voice.listening ? 'रुकें' : 'बोलकर खोजें'}
                  </span>
                </button>
              </div>

              {/* Active Voice Listening Bar */}
              {(voice.listening || voice.error) && (
                <div className="border-t border-slate-100 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 bg-slate-50/70 rounded-b-xl">
                  {voice.listening ? (
                    <>
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex items-end gap-0.5 h-4 shrink-0" aria-hidden="true">
                          <span className="w-1 h-full bg-rose-600 rounded-full voice-bar" />
                          <span
                            className="w-1 h-full bg-rose-600 rounded-full voice-bar"
                            style={{ animationDelay: '0.15s' }}
                          />
                          <span
                            className="w-1 h-full bg-rose-600 rounded-full voice-bar"
                            style={{ animationDelay: '0.3s' }}
                          />
                          <span
                            className="w-1 h-full bg-rose-600 rounded-full voice-bar"
                            style={{ animationDelay: '0.45s' }}
                          />
                        </div>
                        <p className="text-sm text-slate-800 truncate">
                          {voice.interimText
                            ? `सुना: "${voice.interimText}"`
                            : voice.lang === 'hi-IN'
                              ? 'सुन रहा हूँ... नाम या नंबर बोलें'
                              : 'Listening... speak name or number'}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 p-0.5 bg-slate-200/80 rounded-lg self-start sm:self-center shrink-0">
                        <button
                          type="button"
                          onClick={() => handleSwitchVoiceLang('hi-IN')}
                          className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                            voice.lang === 'hi-IN' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                          }`}
                        >
                          हिंदी
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSwitchVoiceLang('en-IN')}
                          className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                            voice.lang === 'en-IN' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                          }`}
                        >
                          English
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="flex items-center justify-between gap-2 w-full text-sm text-rose-700">
                      <span>{voice.error}</span>
                      <button
                        type="button"
                        onClick={voice.clearError}
                        className="p-1 text-rose-600 hover:text-rose-900"
                        aria-label="त्रुटि हटाएँ"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              )}
              </div>
            </div>

            {/* Quick Voice Language & Filter Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto max-w-full">
                {(
                  [
                    { id: 'all', label: `सभी (${stats.total})` },
                    { id: 'with-phone', label: `नंबर (${stats.withPhone})` },
                    { id: 'missing', label: `खाली (${stats.missing})` },
                    { id: 'favorites', label: `पसंदीदा (${favorites.length})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`min-h-[34px] px-2.5 sm:px-3 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                      activeTab === tab.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {voice.supported && !voice.listening && (
                <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500">
                  <span>आवाज़ भाषा:</span>
                  <button
                    type="button"
                    onClick={() => voice.setLang('hi-IN')}
                    className={`px-2 py-1 rounded-md font-semibold transition-colors ${
                      voice.lang === 'hi-IN'
                        ? 'bg-[#1B2A4A] text-white'
                        : 'text-slate-600 hover:bg-slate-200/70'
                    }`}
                  >
                    हिंदी
                  </button>
                  <button
                    type="button"
                    onClick={() => voice.setLang('en-IN')}
                    className={`px-2 py-1 rounded-md font-semibold transition-colors ${
                      voice.lang === 'en-IN'
                        ? 'bg-[#1B2A4A] text-white'
                        : 'text-slate-600 hover:bg-slate-200/70'
                    }`}
                  >
                    English
                  </button>
                </div>
              )}
            </div>

            {/* Recent Called Strip (when query empty and on All tab) */}
            {!searchQuery && activeTab === 'all' && recentAdvocates.length > 0 && (
              <div className="space-y-2">
                <h2 className="text-xs font-semibold text-slate-500">हाल ही में कॉल किए गए</h2>
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {recentAdvocates.map((adv) => (
                    <a
                      key={adv.id}
                      href={cleanTelHref(adv.phone)}
                      onClick={() => handleCallLog(adv)}
                      className="shrink-0 inline-flex items-center gap-2.5 min-h-[44px] px-3.5 rounded-xl bg-white border border-slate-200 hover:border-[#0D7A5F] transition-colors"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#0D7A5F] shrink-0" aria-hidden="true" />
                      <span className="text-sm font-semibold text-slate-900 whitespace-nowrap max-w-[160px] truncate">
                        {adv.name.replace(/^श्री\s+|^श्रीमति\s+|^कु०\s+|^कुमारी\s+/, '')}
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Search Result Count */}
            {searchQuery.trim() && (
              <p className="text-sm text-slate-600 tabular-nums">
                &ldquo;{searchQuery.trim()}&rdquo; के लिए{' '}
                <span className="font-bold text-slate-900">{filteredAdvocates.length}</span> परिणाम
              </p>
            )}

            {/* Advocate Cards Grid */}
            {displayedAdvocates.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2">
                <p className="text-lg font-bold text-slate-900">
                  {activeTab === 'favorites'
                    ? 'अभी कोई पसंदीदा अधिवक्ता नहीं जुड़ा'
                    : 'कोई मिलता-जुलता नाम या नंबर नहीं मिला'}
                </p>
                <p className="text-sm text-slate-600">
                  {activeTab === 'favorites'
                    ? 'किसी भी अधिवक्ता कार्ड पर स्टार बटन दबाकर उन्हें यहाँ सेव करें।'
                    : 'कृपया नाम की अलग वर्तनी, हिंदी या मोबाइल नंबर के कुछ अंक डालकर खोजें।'}
                </p>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="mt-2 inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl bg-[#1B2A4A] text-white text-sm font-semibold hover:bg-[#131E36] transition-colors"
                  >
                    सभी अधिवक्ता देखें
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
                  {displayedAdvocates.map((adv) => (
                    <AdvocateCard
                      key={adv.id}
                      advocate={adv}
                      isFavorite={favoriteSet.has(adv.id)}
                      onToggleFavorite={toggleFavorite}
                      onOpenDetails={setDetailAdvocate}
                      onRequestAddNumber={setAddModalAdvocate}
                      onCallLog={handleCallLog}
                    />
                  ))}
                </div>

                {filteredAdvocates.length > displayedAdvocates.length && (
                  <div className="pt-2 text-center">
                    <button
                      type="button"
                      onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                      className="inline-flex items-center justify-center min-h-[46px] px-6 rounded-xl bg-white border border-slate-300 hover:border-slate-400 text-sm font-semibold text-slate-800 transition-colors tabular-nums"
                    >
                      और दिखाएँ ({filteredAdvocates.length - displayedAdvocates.length} शेष)
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {/* Admin Verification Console */}
        {activeTab === 'admin' && isAdmin && user && (
          <AdminPanel
            adminUser={user}
            requests={requests}
            loading={requestsLoading}
            onActionDone={showToast}
          />
        )}

        {/* My Requests View */}
        {activeTab === 'requests' && (
          user ? (
            <MyRequestsPanel
              requests={requests}
              loading={requestsLoading}
              onDeleted={showToast}
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4 max-w-md mx-auto">
              <ClipboardList className="w-10 h-10 text-slate-400 mx-auto" />
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-slate-900">अपने अनुरोध देखने के लिए लॉगिन करें</h2>
                <p className="text-sm text-slate-600">
                  लॉगिन करने के बाद आप देख सकते हैं कि आपका भेजा गया नंबर एडमिन द्वारा स्वीकृत हुआ या नहीं।
                </p>
              </div>
              <button
                type="button"
                onClick={() => void signIn()}
                disabled={signingIn}
                className="w-full min-h-[46px] rounded-xl bg-[#1B2A4A] text-white text-sm font-semibold hover:bg-[#131E36] transition-colors"
              >
                Google से लॉगिन करें
              </button>
            </div>
          )
        )}
      </main>

      {/* Desktop Quiet Footer */}
      <footer className="hidden md:block border-t border-slate-200/80 bg-white">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between text-xs text-slate-500">
          <span>दमोह अधिवक्ता निर्देशिका · सूची स्रोत: अधिवक्ता मोबाइल नंबर PDF</span>
          <span>सभी नंबर बदलाव केवल एडमिन सत्यापन के बाद प्रकाशित होते हैं</span>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Tab Bar — 64px height + safe area */}
      <nav
        aria-label="मुख्य नेविगेशन"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-4 h-16 items-center">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors ${
              activeTab === 'all' || activeTab === 'with-phone'
                ? 'text-[#1B2A4A]'
                : 'text-slate-500'
            }`}
          >
            <Users className="w-5 h-5" aria-hidden="true" />
            <span className="text-[11px] font-semibold leading-none whitespace-nowrap">सभी</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('missing')}
            className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors ${
              activeTab === 'missing' ? 'text-[#1B2A4A]' : 'text-slate-500'
            }`}
          >
            <PhoneMissed className="w-5 h-5" aria-hidden="true" />
            <span className="text-[11px] font-semibold leading-none whitespace-nowrap">
              बिना नंबर
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('favorites')}
            className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors ${
              activeTab === 'favorites' ? 'text-[#1B2A4A]' : 'text-slate-500'
            }`}
          >
            <Star
              className={`w-5 h-5 ${activeTab === 'favorites' ? 'fill-[#1B2A4A]' : ''}`}
              aria-hidden="true"
            />
            <span className="text-[11px] font-semibold leading-none whitespace-nowrap">
              पसंदीदा
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab(isAdmin ? 'admin' : 'requests')}
            className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors relative ${
              activeTab === 'admin' || activeTab === 'requests'
                ? 'text-[#1B2A4A]'
                : 'text-slate-500'
            }`}
          >
            {isAdmin ? (
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            ) : (
              <ClipboardList className="w-5 h-5" aria-hidden="true" />
            )}
            <span className="text-[11px] font-semibold leading-none whitespace-nowrap">
              {isAdmin ? (pendingCount > 0 ? `एडमिन (${pendingCount})` : 'एडमिन') : 'अनुरोध'}
            </span>
          </button>
        </div>
      </nav>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed left-4 right-4 sm:left-auto sm:right-6 bottom-20 md:bottom-6 z-50 sm:max-w-sm bg-[#1B2A4A] text-white text-sm font-medium px-4 py-3 rounded-xl shadow-lg flex items-center justify-between gap-3"
        >
          <span className="leading-snug">{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="बंद करें"
            className="p-1 text-white/80 hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Detail Sheet */}
      <AdvocateDetailSheet
        advocate={detailAdvocate}
        isFavorite={detailAdvocate ? favoriteSet.has(detailAdvocate.id) : false}
        isAdmin={isAdmin}
        onClose={() => setDetailAdvocate(null)}
        onToggleFavorite={toggleFavorite}
        onRequestAddOrEdit={(adv) => setAddModalAdvocate(adv)}
        onCallLog={handleCallLog}
      />

      {/* Add / Edit Number Secure Modal */}
      <AddNumberModal
        key={addModalAdvocate?.id ?? 'closed'}
        advocate={addModalAdvocate}
        user={user}
        isAdmin={isAdmin}
        signingIn={signingIn}
        onSignIn={signIn}
        onClose={() => setAddModalAdvocate(null)}
        onSubmitted={(msg) => showToast(msg)}
      />
    </div>
  );
}
