import React, { useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Eye,
  Play,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { speakText } from '../utils/speech';
import { mediaUrl } from '../api';

export function GestureDetailModal({ gesture, onClose, onPractice }) {
  const [showAltImage, setShowAltImage] = useState(false);

  useEffect(() => {
    setShowAltImage(false);
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gesture, onClose]);

  if (!gesture) return null;

  const activeImg = mediaUrl(showAltImage && gesture.alt_image_url ? gesture.alt_image_url : gesture.image_url);
  const tr = gesture.translations || {};

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 px-6 py-4 backdrop-blur">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-extrabold text-slate-900">{gesture.display_name}</h2>
              <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-700 ring-1 ring-sky-200">
                {gesture.category}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-slate-700">
                {gesture.gesture_type}
              </span>
              {gesture.live_supported ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Live Recognition Supported
                </span>
              ) : (
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                  Dictionary Reference Only
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-500">{gesture.meaning}</p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid gap-6 p-6 md:grid-cols-2">
          {/* Media Stage */}
          <div className="space-y-3">
            {gesture.video_url ? (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
                <video
                  src={mediaUrl(gesture.video_url)}
                  poster={mediaUrl(gesture.image_url) || undefined}
                  controls
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="aspect-video w-full object-contain"
                />
              </div>
            ) : activeImg ? (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                <img
                  src={activeImg}
                  alt={gesture.display_name}
                  className="h-64 w-full object-contain p-2"
                />
              </div>
            ) : (
              <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-slate-500">
                <Eye className="mb-2 h-8 w-8 text-slate-400" />
                <p className="text-sm font-semibold">Text Sign Guide Only</p>
                <p className="mt-1 text-xs">
                  No local photo or video file is attached to this vocabulary entry yet.
                </p>
              </div>
            )}

            {gesture.alt_image_url && gesture.image_url && !gesture.video_url && (
              <div className="flex gap-2">
                <button
                  onClick={() => setShowAltImage(false)}
                  className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold border ${
                    !showAltImage ? 'border-sky-500 bg-sky-50 text-sky-700' : 'border-slate-200 text-slate-600'
                  }`}
                >
                  Dataset Photo
                </button>
                <button
                  onClick={() => setShowAltImage(true)}
                  className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold border ${
                    showAltImage ? 'border-sky-500 bg-sky-50 text-sky-700' : 'border-slate-200 text-slate-600'
                  }`}
                >
                  ISLRTC Chart
                </button>
              </div>
            )}

            {gesture.video_url && gesture.image_url && (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2">
                <div className="mb-1 text-[11px] font-semibold text-slate-500">Reference Photo / Poster</div>
                <img src={mediaUrl(gesture.image_url)} alt={`${gesture.display_name} reference`} className="h-32 w-full rounded object-contain" />
              </div>
            )}
          </div>

          {/* Info & Translations */}
          <div className="space-y-4">
            <div className="rounded-xl bg-sky-50/70 p-4 ring-1 ring-sky-100">
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-sky-800">
                <Sparkles className="h-3.5 w-3.5" />
                How to Perform This Sign
              </div>
              <p className="text-sm leading-relaxed text-slate-700">{gesture.explanation}</p>
            </div>

            <div className="rounded-xl border border-slate-200 p-4">
              <div className="mb-2.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                Translations (Tap Speaker to Hear)
              </div>
              <div className="space-y-2 text-sm">
                {[
                  { code: 'en', label: 'English', val: tr.en || gesture.display_name },
                  { code: 'hi', label: 'Hindi (हिन्दी)', val: tr.hi },
                  { code: 'kn', label: 'Kannada (ಕನ್ನಡ)', val: tr.kn },
                  { code: 'ml', label: 'Malayalam (മലയാളം)', val: tr.ml },
                ]
                  .filter((row) => row.val)
                  .map((row) => (
                    <div
                      key={row.code}
                      className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2"
                    >
                      <div>
                        <span className="text-[11px] font-semibold text-slate-500">{row.label}: </span>
                        <span className="font-bold text-slate-900">{row.val}</span>
                      </div>
                      <button
                        onClick={() => speakText(row.val, row.code)}
                        className="rounded-md p-1.5 text-sky-700 hover:bg-sky-100"
                        title={`Speak in ${row.label}`}
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
              </div>
            </div>

            <div className="space-y-1 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs text-slate-600">
              <div>
                <span className="font-semibold text-slate-700">Dataset Source:</span> {gesture.source_dataset}
              </div>
              <div>
                <span className="font-semibold text-slate-700">Recognition Status:</span>{' '}
                {gesture.live_supported
                  ? `Trained & verified (${gesture.model_mode} model)`
                  : gesture.verification_status}
              </div>
              {gesture.contributor && (
                <div>
                  <span className="font-semibold text-slate-700">Contributor:</span> {gesture.contributor}
                </div>
              )}
            </div>

            {gesture.live_supported ? (
              <button
                onClick={() => onPractice(gesture)}
                className="btn-primary w-full"
              >
                <Camera className="h-4 w-4" />
                Practice with Camera (Live Match Check)
              </button>
            ) : (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                <span className="font-bold">Dictionary-only entry:</span> This sign has no trained live-recognition model class yet, so it cannot be auto-matched via webcam. Use the image/video above to practice manually.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
