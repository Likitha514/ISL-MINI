import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Camera,
  CameraOff,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  HelpCircle,
  RefreshCw,
  Volume2,
  XCircle,
} from 'lucide-react';
import { api, mediaUrl } from '../api';
import { speakText } from '../utils/speech';

const MASTERY_STORAGE_KEY = 'isl_learning_mastery_v1';

function loadMastery() {
  try {
    const raw = localStorage.getItem(MASTERY_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function LearningCentrePage({ initialPracticeGesture = null, onClearInitialPractice }) {
  const [modules, setModules] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('alphabets'); // alphabets | numbers | emergency | words | quiz
  const [currentIndex, setCurrentIndex] = useState(0);
  const [mastery, setMastery] = useState(() => loadMastery());

  // Live camera practice state
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  const runningRef = useRef(false);
  const inFlightRef = useRef(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [practiceStatus, setPracticeStatus] = useState(null);
  const [practiceError, setPracticeError] = useState('');

  // Quiz state
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [quizAnswered, setQuizAnswered] = useState(null);
  const [quizSeed, setQuizSeed] = useState(1);

  useEffect(() => {
    let mounted = true;
    api
      .learningModules()
      .then((res) => {
        if (!mounted) return;
        setModules(res);
      })
      .finally(() => mounted && setLoading(false));
    return () => {
      mounted = false;
    };
  }, []);

  const stopCamera = useCallback(() => {
    runningRef.current = false;
    setCameraOn(false);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  // Jump straight to a gesture when user clicked "Practice with Camera" from Dictionary
  useEffect(() => {
    if (!initialPracticeGesture || !modules) return;
    const cat = initialPracticeGesture.category;
    let tab = 'alphabets';
    if (cat === 'Emergency' || cat === 'Medical') tab = 'emergency';
    else if (cat === 'Numbers') tab = 'numbers';
    else if (cat !== 'Alphabets') tab = 'words';
    setActiveTab(tab);
    const list = modules[tab] || [];
    const idx = list.findIndex((g) => g.label === initialPracticeGesture.label);
    if (idx >= 0) setCurrentIndex(idx);
    if (onClearInitialPractice) onClearInitialPractice();
  }, [initialPracticeGesture, modules, onClearInitialPractice]);

  const currentList = useMemo(() => {
    if (!modules || activeTab === 'quiz') return [];
    return modules[activeTab] || [];
  }, [modules, activeTab]);

  const currentItem = currentList[currentIndex] || null;

  const markMastered = useCallback((id) => {
    setMastery((prev) => {
      if (prev[id]) return prev;
      const next = { ...prev, [id]: { masteredAt: new Date().toISOString() } };
      try {
        localStorage.setItem(MASTERY_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  }, []);

  const captureAndVerify = useCallback(async () => {
    if (!runningRef.current || !currentItem || !currentItem.live_supported) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2 || inFlightRef.current) {
      timerRef.current = setTimeout(captureAndVerify, 220);
      return;
    }

    inFlightRef.current = true;
    try {
      const vw = video.videoWidth || 640;
      const vh = video.videoHeight || 480;
      const targetW = 480;
      const targetH = Math.round((vh / vw) * targetW);
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, targetW, targetH);
      const image = canvas.toDataURL('image/jpeg', 0.72);

      const res = await api.predict({
        image,
        mode: currentItem.model_mode === 'emergency' ? 'emergency' : 'alphabet',
        mirror: true,
        confidence_threshold: currentItem.model_mode === 'emergency' ? 0.6 : 0.58,
      });

      const predicted = String(res.label || '').toUpperCase();
      const target = String(currentItem.label || '').toUpperCase();
      const isMatch = Boolean(res.recognized) && predicted === target;

      if (isMatch) {
        markMastered(currentItem.id);
      }

      setPracticeStatus({
        status: res.status,
        recognized: res.recognized,
        predicted,
        displayText: res.display_text,
        confidence: res.confidence || 0,
        isMatch,
        handCount: res.hand_count || 0,
      });
    } catch (err) {
      setPracticeError(err.message || 'Prediction request failed.');
    } finally {
      inFlightRef.current = false;
      if (runningRef.current) {
        timerRef.current = setTimeout(captureAndVerify, currentItem.model_mode === 'emergency' ? 140 : 250);
      }
    }
  }, [currentItem, markMastered]);

  const startPracticeCamera = async () => {
    setPracticeError('');
    setPracticeStatus(null);
    if (!currentItem?.live_supported) return;
    try {
      await api.resetBuffer().catch(() => {});
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      runningRef.current = true;
      setCameraOn(true);
      timerRef.current = setTimeout(captureAndVerify, 300);
    } catch (err) {
      setPracticeError('Unable to access webcam. Allow camera permissions in your browser and try again.');
    }
  };

  useEffect(() => {
    setPracticeStatus(null);
    setPracticeError('');
    if (cameraOn) {
      api.resetBuffer().catch(() => {});
    }
  }, [currentIndex, activeTab, cameraOn]);

  // Build quiz questions from all image/video-backed items
  const quizQuestions = useMemo(() => {
    if (!modules) return [];
    const pool = [...(modules.alphabets || []), ...(modules.numbers || []), ...(modules.emergency || [])].filter(
      (g) => g.image_url
    );
    if (pool.length < 4) return [];
    // Deterministic pseudo-shuffle using quizSeed
    const shuffled = [...pool].sort((a, b) => {
      const ha = (a.id.charCodeAt(a.id.length - 1) * 31 + quizSeed * 17) % 97;
      const hb = (b.id.charCodeAt(b.id.length - 1) * 31 + quizSeed * 17) % 97;
      return ha - hb;
    });
    return shuffled.slice(0, 10).map((target, idx) => {
      const distractors = pool
        .filter((x) => x.id !== target.id)
        .sort((a, b) => ((a.label.charCodeAt(0) + idx + quizSeed) % 29) - ((b.label.charCodeAt(0) + idx + quizSeed) % 29))
        .slice(0, 3);
      const options = [target, ...distractors].sort((a, b) => a.display_name.localeCompare(b.display_name));
      return { target, options };
    });
  }, [modules, quizSeed]);

  const totalLearnable = useMemo(() => {
    if (!modules) return 0;
    return (
      (modules.alphabets?.length || 0) +
      (modules.numbers?.length || 0) +
      (modules.emergency?.length || 0) +
      (modules.words?.length || 0)
    );
  }, [modules]);

  const masteredCount = Object.keys(mastery).length;
  const progressPct = totalLearnable ? Math.min(100, Math.round((masteredCount / totalLearnable) * 100)) : 0;

  if (loading) {
    return (
      <div className="card-surface p-10 text-center text-sm text-slate-500">
        Loading Learning Centre modules...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Progress Bar */}
      <div className="card-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700 ring-1 ring-indigo-200">
              <GraduationCap className="h-3.5 w-3.5" />
              Ananya’s Learning Module + Live Camera Verification
            </div>
            <h1 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              ISL Learning Centre
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Learn alphabets, numbers, emergency gestures, and everyday word videos with step-by-step instructions, interactive quizzes, and camera practice.
            </p>
          </div>
          <div className="w-full max-w-xs rounded-2xl bg-indigo-50/70 p-4 ring-1 ring-indigo-100">
            <div className="flex items-center justify-between text-xs font-bold text-indigo-900">
              <span className="flex items-center gap-1">
                <Award className="h-4 w-4 text-amber-500" />
                Mastery Progress
              </span>
              <span>
                {masteredCount} / {totalLearnable} ({progressPct}%)
              </span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-indigo-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-sky-500 transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {[
            { id: 'alphabets', label: `Alphabets A–Z (${modules?.alphabets?.length || 0})` },
            { id: 'numbers', label: `Numbers 0–9 (${modules?.numbers?.length || 0})` },
            { id: 'emergency', label: `Emergency & Medical (${modules?.emergency?.length || 0})` },
            { id: 'words', label: `Common Word Videos (${modules?.words?.length || 0})` },
            { id: 'quiz', label: 'Interactive Quiz (10 Q)' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                stopCamera();
                setActiveTab(tab.id);
                setCurrentIndex(0);
              }}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                activeTab === tab.id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* LESSON VIEW */}
      {activeTab !== 'quiz' && currentItem && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Lesson Card */}
          <div className="card-surface space-y-4 p-6 lg:col-span-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-extrabold text-slate-900">{currentItem.display_name}</h2>
                {mastery[currentItem.id] && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Practiced
                  </span>
                )}
              </div>
              <span className="text-xs font-semibold text-slate-500">
                {currentIndex + 1} / {currentList.length}
              </span>
            </div>

            {currentItem.video_url ? (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-950">
                <video
                  key={currentItem.video_url}
                  src={mediaUrl(currentItem.video_url)}
                  poster={mediaUrl(currentItem.image_url) || undefined}
                  controls
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="aspect-video w-full object-contain"
                />
              </div>
            ) : currentItem.image_url ? (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-3">
                <img
                  src={mediaUrl(currentItem.alt_image_url || currentItem.image_url)}
                  alt={currentItem.display_name}
                  className="h-64 w-full object-contain"
                />
              </div>
            ) : null}

            <div className="rounded-xl bg-sky-50/70 p-4 text-sm leading-relaxed text-slate-700 ring-1 ring-sky-100">
              <div className="mb-1 text-xs font-bold uppercase text-sky-800">Step-by-Step Guide</div>
              {currentItem.explanation}
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              {currentItem.translations?.en && (
                <button
                  onClick={() => speakText(currentItem.translations.en, 'en')}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 font-semibold text-slate-800 hover:bg-slate-200"
                >
                  <Volume2 className="h-3.5 w-3.5 text-sky-600" />
                  EN: {currentItem.translations.en}
                </button>
              )}
              {currentItem.translations?.hi && (
                <button
                  onClick={() => speakText(currentItem.translations.hi, 'hi')}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 font-semibold text-slate-800 hover:bg-slate-200"
                >
                  <Volume2 className="h-3.5 w-3.5 text-sky-600" />
                  HI: {currentItem.translations.hi}
                </button>
              )}
              {currentItem.translations?.kn && (
                <button
                  onClick={() => speakText(currentItem.translations.kn, 'kn')}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 font-semibold text-slate-800 hover:bg-slate-200"
                >
                  <Volume2 className="h-3.5 w-3.5 text-sky-600" />
                  KN: {currentItem.translations.kn}
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                disabled={currentIndex === 0}
                className="btn-secondary"
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </button>
              {!currentItem.live_supported && (
                <button
                  onClick={() => markMastered(currentItem.id)}
                  className="rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100"
                >
                  {mastery[currentItem.id] ? 'Completed ✓' : 'Mark as Reviewed'}
                </button>
              )}
              <button
                onClick={() => setCurrentIndex((i) => Math.min(currentList.length - 1, i + 1))}
                disabled={currentIndex === currentList.length - 1}
                className="btn-primary"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Right: Live Camera Verification */}
          <div className="card-surface flex flex-col justify-between space-y-4 p-6 lg:col-span-6">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Practice with Camera (Independent Verification)
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                The camera independently predicts your gesture using the trained AI model and compares it against{' '}
                <strong>{currentItem.display_name}</strong>.
              </p>

              {currentItem.live_supported ? (
                <div className="mt-4 space-y-3">
                  <div className="relative overflow-hidden rounded-2xl bg-slate-900 aspect-video">
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      className="h-full w-full scale-x-[-1] object-cover"
                    />
                    <canvas ref={canvasRef} className="hidden" />
                    {!cameraOn && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/85 text-slate-300">
                        <Camera className="mb-2 h-10 w-10 text-sky-400" />
                        <p className="text-sm font-semibold">Click “Start Practice Camera”</p>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2">
                    {!cameraOn ? (
                      <button onClick={startPracticeCamera} className="btn-primary flex-1">
                        <Camera className="h-4 w-4" />
                        Start Practice Camera
                      </button>
                    ) : (
                      <button
                        onClick={stopCamera}
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"
                      >
                        <CameraOff className="h-4 w-4" />
                        Stop Camera
                      </button>
                    )}
                  </div>

                  {practiceError && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                      {practiceError}
                    </div>
                  )}

                  {practiceStatus && (
                    <div
                      className={`rounded-2xl border p-4 text-sm ${
                        practiceStatus.isMatch
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                          : practiceStatus.recognized
                          ? 'border-amber-300 bg-amber-50 text-amber-900'
                          : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold">
                        <span className="flex items-center gap-1.5">
                          {practiceStatus.isMatch ? (
                            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                          ) : (
                            <HelpCircle className="h-5 w-5 text-slate-500" />
                          )}
                          {practiceStatus.isMatch
                            ? `Correct! Matched ${currentItem.display_name}`
                            : practiceStatus.status === 'no_hand'
                            ? 'No hand detected — show your hand(s)'
                            : practiceStatus.status === 'collecting'
                            ? practiceStatus.displayText
                            : practiceStatus.recognized
                            ? `Predicted: ${practiceStatus.predicted} (Try ${currentItem.display_name})`
                            : practiceStatus.displayText}
                        </span>
                        {practiceStatus.confidence > 0 && (
                          <span className="text-xs font-extrabold">
                            {(practiceStatus.confidence * 100).toFixed(1)}%
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center text-sm text-amber-900">
                  <p className="font-bold">Live auto-matching unavailable for this entry</p>
                  <p className="mt-1 text-xs">
                    This sign is a verified dictionary reference ({currentItem.category}). Only the 34 trained model classes (Alphabets A–Z and 8 Emergency words) have live webcam classification.
                  </p>
                </div>
              )}
            </div>

            {/* Quick lesson selector strip */}
            <div className="mt-4 border-t border-slate-100 pt-4">
              <div className="mb-2 text-[11px] font-bold uppercase text-slate-500">
                Jump to Lesson ({currentList.length})
              </div>
              <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                {currentList.map((item, idx) => (
                  <button
                    key={item.id}
                    onClick={() => setCurrentIndex(idx)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      idx === currentIndex
                        ? 'bg-indigo-600 text-white'
                        : mastery[item.id]
                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {item.label.length <= 2 ? item.label : item.display_name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* QUIZ VIEW */}
      {activeTab === 'quiz' && (
        <div className="card-surface mx-auto max-w-2xl p-6">
          {quizQuestions.length === 0 ? (
            <div className="text-center text-sm text-slate-500">Not enough visual entries to build a quiz.</div>
          ) : quizIndex >= quizQuestions.length ? (
            <div className="space-y-4 py-8 text-center">
              <Award className="mx-auto h-14 w-14 text-amber-500" />
              <h2 className="text-2xl font-extrabold text-slate-900">Quiz Complete!</h2>
              <p className="text-lg font-bold text-indigo-700">
                Score: {quizScore} / {quizQuestions.length} (
                {Math.round((quizScore / quizQuestions.length) * 100)}%)
              </p>
              <button
                onClick={() => {
                  setQuizSeed((s) => s + 1);
                  setQuizIndex(0);
                  setQuizScore(0);
                  setQuizAnswered(null);
                }}
                className="btn-primary"
              >
                <RefreshCw className="h-4 w-4" />
                Start New Quiz
              </button>
            </div>
          ) : (
            (() => {
              const q = quizQuestions[quizIndex];
              return (
                <div className="space-y-5">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                    <span>
                      Question {quizIndex + 1} of {quizQuestions.length}
                    </span>
                    <span className="text-emerald-700">Score: {quizScore}</span>
                  </div>
                  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <img
                      src={mediaUrl(q.target.alt_image_url || q.target.image_url)}
                      alt="Identify this ISL sign"
                      className="mx-auto h-56 object-contain"
                    />
                  </div>
                  <div className="text-center text-sm font-bold text-slate-800">
                    Which Indian Sign Language gesture is shown above?
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {q.options.map((opt) => {
                      const chosen = quizAnswered === opt.id;
                      const isCorrect = opt.id === q.target.id;
                      let cls = 'border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50';
                      if (quizAnswered) {
                        if (isCorrect) cls = 'border-emerald-500 bg-emerald-50 text-emerald-900';
                        else if (chosen) cls = 'border-rose-400 bg-rose-50 text-rose-900';
                        else cls = 'border-slate-100 bg-slate-50 opacity-60';
                      }
                      return (
                        <button
                          key={opt.id}
                          disabled={Boolean(quizAnswered)}
                          onClick={() => {
                            setQuizAnswered(opt.id);
                            if (opt.id === q.target.id) {
                              setQuizScore((s) => s + 1);
                              markMastered(q.target.id);
                            }
                          }}
                          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-bold transition ${cls}`}
                        >
                          <span>{opt.display_name}</span>
                          {quizAnswered && isCorrect && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                          {quizAnswered && chosen && !isCorrect && <XCircle className="h-4 w-4 text-rose-600" />}
                        </button>
                      );
                    })}
                  </div>
                  {quizAnswered && (
                    <div className="space-y-3 rounded-xl bg-sky-50 p-4 text-xs text-slate-700 ring-1 ring-sky-100">
                      <div>
                        <strong>Explanation:</strong> {q.target.explanation}
                      </div>
                      <button
                        onClick={() => {
                          setQuizAnswered(null);
                          setQuizIndex((i) => i + 1);
                        }}
                        className="btn-primary w-full"
                      >
                        {quizIndex + 1 === quizQuestions.length ? 'Finish Quiz' : 'Next Question'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })()
          )}
        </div>
      )}
    </div>
  );
}
