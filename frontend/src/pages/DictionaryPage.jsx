import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Camera,
  CheckCircle2,
  Film,
  Image as ImageIcon,
  Search,
  Sparkles,
} from 'lucide-react';
import { api, mediaUrl } from '../api';
import { GestureDetailModal } from '../components/GestureDetailModal';

const DEFAULT_CATEGORIES = [
  'Alphabets',
  'Numbers',
  'Greetings',
  'Emergency',
  'Medical',
  'Daily Communication',
  'Common Words',
  'Important Phrases',
];

export function DictionaryPage({ onPracticeGesture }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [liveOnly, setLiveOnly] = useState(false);
  const [mediaOnly, setMediaOnly] = useState(false);
  const [selected, setSelected] = useState(null);
  const [showPriorityAudit, setShowPriorityAudit] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .library()
      .then((res) => {
        if (!active) return;
        setData(res);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Failed to load Gesture Library.');
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const categories = data?.categories || DEFAULT_CATEGORIES;

  const filtered = useMemo(() => {
    const list = data?.gestures || [];
    const q = query.trim().toLowerCase();
    return list.filter((g) => {
      if (category !== 'all' && g.category !== category) return false;
      if (liveOnly && !g.live_supported) return false;
      if (mediaOnly && !g.video_url && !g.image_url) return false;
      if (q) {
        const hay = [
          g.label,
          g.display_name,
          g.meaning,
          g.category,
          g.explanation,
          g.translations?.en,
          g.translations?.hi,
          g.translations?.kn,
          g.translations?.ml,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, query, category, liveOnly, mediaOnly]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="card-surface p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
              <BookOpen className="h-3.5 w-3.5" />
              Central Gesture Library
            </div>
            <h1 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              ISL Dictionary &amp; Sign Library
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Unified catalog of verified A–Z alphabets, 0–9 numbers, live emergency gestures, MP4 sign videos (INCLUDE / ISLRTC), and multilingual EN / HI / KN guides.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
            <div className="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200">
              <div className="text-lg font-extrabold text-slate-900">{data?.total_all ?? '—'}</div>
              <div className="text-[11px] font-medium text-slate-500">Total Signs</div>
            </div>
            <div className="rounded-xl bg-emerald-50 px-3 py-2 ring-1 ring-emerald-200">
              <div className="text-lg font-extrabold text-emerald-700">{data?.live_supported_count ?? '—'}</div>
              <div className="text-[11px] font-medium text-emerald-700">Live Trained</div>
            </div>
            <div className="rounded-xl bg-sky-50 px-3 py-2 ring-1 ring-sky-200">
              <div className="text-lg font-extrabold text-sky-700">{data?.video_backed_count ?? '—'}</div>
              <div className="text-[11px] font-medium text-sky-700">MP4 Videos</div>
            </div>
            <div className="rounded-xl bg-amber-50 px-3 py-2 ring-1 ring-amber-200">
              <div className="text-lg font-extrabold text-amber-700">{data?.dictionary_only_count ?? '—'}</div>
              <div className="text-[11px] font-medium text-amber-700">Reference Only</div>
            </div>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="mt-5 grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search in English, हिन्दी, or ಕನ್ನಡ (e.g., help, doctor, पानी, ಸಹಾಯ)..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-sky-400 focus:bg-white focus:ring-2 focus:ring-sky-100"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 md:col-span-6 md:justify-end">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <input
                type="checkbox"
                checked={liveOnly}
                onChange={(e) => setLiveOnly(e.target.checked)}
                className="accent-emerald-600"
              />
              Live-Recognized Only
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <input
                type="checkbox"
                checked={mediaOnly}
                onChange={(e) => setMediaOnly(e.target.checked)}
                className="accent-sky-600"
              />
              With Video / Photo
            </label>
            <button
              onClick={() => setShowPriorityAudit((v) => !v)}
              className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
            >
              {showPriorityAudit ? 'Hide' : 'Show'} 30 Priority Words Audit
            </button>
          </div>
        </div>

        {/* Category Pills */}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            onClick={() => setCategory('all')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
              category === 'all'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            All ({data?.total_all ?? 0})
          </button>
          {categories.map((cat) => {
            const count = data?.category_counts?.[cat] || 0;
            return (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  category === cat
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Priority 30 Words Audit Panel */}
      {showPriorityAudit && data?.priority_audit && (
        <div className="card-surface p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                30 Priority Emergency &amp; Everyday Words — Honest Support Status
              </h2>
              <p className="text-xs text-slate-500">
                Distinguishes signs backed by a trained live-recognition model vs dictionary video/text references.
              </p>
            </div>
            <div className="flex gap-2 text-[11px] font-semibold">
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-emerald-700 ring-1 ring-emerald-200">
                Live Model
              </span>
              <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-sky-700 ring-1 ring-sky-200">
                Video Reference
              </span>
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-amber-800 ring-1 ring-amber-200">
                Text Guide Only
              </span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6">
            {data.priority_audit.map((item) => {
              const cls =
                item.status === 'live_recognized'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : item.status === 'dictionary_video'
                  ? 'bg-sky-50 border-sky-200 text-sky-800'
                  : item.status === 'dictionary_guide'
                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                  : 'bg-slate-50 border-slate-200 text-slate-500';
              return (
                <div
                  key={item.word}
                  className={`rounded-xl border px-3 py-2 text-xs ${cls}`}
                >
                  <div className="font-bold">{item.word}</div>
                  <div className="mt-0.5 text-[10px] opacity-85">
                    {item.status === 'live_recognized'
                      ? 'Live Model ✓'
                      : item.status === 'dictionary_video'
                      ? 'MP4 Video Only'
                      : item.status === 'dictionary_guide'
                      ? 'Text Guide Only'
                      : 'Not Available'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Results Grid */}
      {loading && (
        <div className="card-surface p-10 text-center text-sm text-slate-500">
          Loading unified Gesture Library...
        </div>
      )}
      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
          {error}
        </div>
      )}
      {!loading && !error && (
        <>
          <div className="text-xs font-semibold text-slate-500">
            Showing <span className="text-slate-900">{filtered.length}</span> gestures
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((g) => (
              <div
                key={g.id}
                onClick={() => setSelected(g)}
                className="card-surface group cursor-pointer overflow-hidden transition hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-md"
              >
                <div className="relative h-40 bg-slate-100">
                  {g.image_url ? (
                    <img
                      src={mediaUrl(g.image_url)}
                      alt={g.display_name}
                      loading="lazy"
                      className="h-full w-full object-contain p-2 transition group-hover:scale-105"
                    />
                  ) : g.video_url ? (
                    <div className="flex h-full flex-col items-center justify-center bg-slate-900 text-sky-200">
                      <Film className="h-8 w-8" />
                      <span className="mt-1 text-xs font-semibold">MP4 Video Sign</span>
                    </div>
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 p-4 text-center text-slate-400">
                      <Sparkles className="h-7 w-7 text-slate-300" />
                      <span className="mt-1 text-[11px] font-semibold">Text Guide Entry</span>
                    </div>
                  )}

                  <div className="absolute left-2 top-2 flex flex-wrap gap-1">
                    {g.live_supported ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-600/95 px-2 py-0.5 text-[10px] font-bold text-white shadow">
                        <CheckCircle2 className="h-3 w-3" />
                        LIVE
                      </span>
                    ) : (
                      <span className="rounded-full bg-slate-800/80 px-2 py-0.5 text-[10px] font-semibold text-white">
                        REF
                      </span>
                    )}
                    {g.video_url && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-sky-600/95 px-2 py-0.5 text-[10px] font-bold text-white">
                        <Film className="h-3 w-3" />
                        MP4
                      </span>
                    )}
                    {!g.video_url && g.image_url && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-slate-700 ring-1 ring-slate-200">
                        <ImageIcon className="h-3 w-3" />
                        IMG
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900 group-hover:text-sky-700">
                      {g.display_name}
                    </h3>
                    <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                      {g.category}
                    </span>
                  </div>
                  <div className="mt-1.5 space-y-0.5 text-xs text-slate-600">
                    {g.translations?.hi && (
                      <div className="truncate">
                        <span className="text-slate-400">HI:</span> {g.translations.hi}
                      </div>
                    )}
                    {g.translations?.kn && (
                      <div className="truncate">
                        <span className="text-slate-400">KN:</span> {g.translations.kn}
                      </div>
                    )}
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[11px] font-semibold text-sky-700">
                    <span>View details</span>
                    {g.live_supported && (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <Camera className="h-3 w-3" />
                        Practice
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
          {filtered.length === 0 && (
            <div className="card-surface p-10 text-center text-sm text-slate-500">
              No gestures match your current search/filter criteria.
            </div>
          )}
        </>
      )}

      <GestureDetailModal
        gesture={selected}
        onClose={() => setSelected(null)}
        onPractice={(g) => {
          setSelected(null);
          if (onPracticeGesture) onPracticeGesture(g);
        }}
      />
    </div>
  );
}
