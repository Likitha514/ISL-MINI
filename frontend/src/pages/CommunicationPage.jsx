import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Download,
  Film,
  HeartPulse,
  MessageSquareText,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  Send,
  Trash2,
  Volume2,
} from 'lucide-react';
import { api, mediaUrl } from '../api';
import { getLanguageOptions, speakText } from '../utils/speech';

const LANG_OPTIONS = getLanguageOptions();

const PAIN_FACES = [
  { score: 0, emoji: '😊', label: 'No Pain', color: 'bg-emerald-50 border-emerald-200 text-emerald-800' },
  { score: 2, emoji: '🙂', label: 'Mild', color: 'bg-lime-50 border-lime-200 text-lime-800' },
  { score: 4, emoji: '😐', label: 'Moderate', color: 'bg-amber-50 border-amber-200 text-amber-800' },
  { score: 6, emoji: '😟', label: 'Distressing', color: 'bg-orange-50 border-orange-200 text-orange-800' },
  { score: 8, emoji: '😣', label: 'Severe', color: 'bg-rose-50 border-rose-200 text-rose-800' },
  { score: 10, emoji: '😭', label: 'Unbearable', color: 'bg-red-100 border-red-300 text-red-900' },
];

const QUICK_EMERGENCY_BROADCASTS = [
  { id: 'nurse', label: 'Call Nurse Urgently', text: 'Please call the nurse urgently!', hi: 'कृपया तुरंत नर्स को बुलाएं!', kn: 'ದಯವಿಟ್ಟು ತಕ್ಷಣ ನರ್ಸ್ ಅವರನ್ನು ಕರೆಯಿರಿ!' },
  { id: 'breath', label: 'Breathing Difficulty', text: 'I cannot breathe properly. Oxygen needed.', hi: 'मुझे सांस लेने में दिक्कत हो रही है। ऑक्सीजन चाहिए।', kn: 'ನನಗೆ ಉಸಿರಾಡಲು ಕಷ್ಟವಾಗುತ್ತಿದೆ. ಆಕ್ಸಿಜನ್ ಬೇಕು.' },
  { id: 'chest', label: 'Severe Chest Pain', text: 'Severe chest pain! Please call a doctor immediately.', hi: 'सीने में तेज दर्द है! तुरंत डॉक्टर को बुलाएं।', kn: 'ಎದೆಯಲ್ಲಿ ತೀವ್ರ ನೋವಿದೆ! ತಕ್ಷಣ ವೈದ್ಯರನ್ನು ಕರೆಯಿರಿ.' },
  { id: 'water', label: 'Need Drinking Water', text: 'Please give me drinking water.', hi: 'कृपया मुझे पीने का पानी दें।', kn: 'ದಯವಿಟ್ಟು ನನಗೆ ಕುಡಿಯುವ ನೀರು ಕೊಡಿ.' },
];

const COMM_LOG_KEY = 'isl_comm_log_v1';

export function CommunicationPage({
  sharedSentence = '',
  onSharedSentenceChange,
  onNavigate,
}) {
  const [activeTab, setActiveTab] = useState('builder'); // builder | translator | hospital
  const [lang, setLang] = useState('en');
  const [localInput, setLocalInput] = useState('');
  const [ttsStatus, setTtsStatus] = useState('');
  const [audioUrl, setAudioUrl] = useState(null);
  const [commLog, setCommLog] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(COMM_LOG_KEY) || '[]');
    } catch {
      return [];
    }
  });

  // Text/Speech -> ISL translator state
  const [txText, setTxText] = useState('Good morning, please help doctor');
  const [txLang, setTxLang] = useState('en');
  const [txLoading, setTxLoading] = useState(false);
  const [txResult, setTxResult] = useState(null);
  const [txError, setTxError] = useState('');
  const [playingIdx, setPlayingIdx] = useState(0);
  const [isPlayingSeq, setIsPlayingSeq] = useState(false);
  const [listening, setListening] = useState(false);
  const recRef = useRef(null);
  const playTimerRef = useRef(null);

  // Hospital mode state (Mehek's ISL Connect)
  const [hospData, setHospData] = useState(null);
  const [hospQuery, setHospQuery] = useState('');
  const [hospCat, setHospCat] = useState('all');
  const [hospUrgency, setHospUrgency] = useState('all');
  const [painScore, setPainScore] = useState(0);
  const [selectedArea, setSelectedArea] = useState('head');
  const [alertBanner, setAlertBanner] = useState(null);

  useEffect(() => {
    if (activeTab === 'hospital' && !hospData) {
      api.hospitalPhrases().then(setHospData).catch(() => {});
    }
  }, [activeTab, hospData]);

  useEffect(() => {
    if (activeTab === 'translator' && !txResult) {
      handleTranslate('Good morning, please help doctor', 'en');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  useEffect(() => {
    return () => {
      if (playTimerRef.current) clearTimeout(playTimerRef.current);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  // Sequence playback loop for Text-to-ISL
  useEffect(() => {
    if (playTimerRef.current) clearTimeout(playTimerRef.current);
    if (!isPlayingSeq || !txResult?.sequence?.length) return;
    const step = txResult.sequence[playingIdx];
    // For video steps, video onEnded advances automatically
    if (step?.video_url) return;
    playTimerRef.current = setTimeout(() => {
      if (playingIdx + 1 < txResult.sequence.length) {
        setPlayingIdx((i) => i + 1);
      } else {
        setIsPlayingSeq(false);
      }
    }, step?.match_type === 'fingerspell' ? 2600 : 1800);
  }, [isPlayingSeq, playingIdx, txResult]);

  const appendLog = (text, source) => {
    if (!text?.trim()) return;
    const entry = {
      id: `${Date.now()}`,
      text: text.trim(),
      source,
      lang,
      timestamp: new Date().toLocaleTimeString(),
    };
    const next = [entry, ...commLog].slice(0, 40);
    setCommLog(next);
    try {
      localStorage.setItem(COMM_LOG_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const speakWithFallback = async (text, language = lang) => {
    if (!text?.trim()) return;
    setTtsStatus('');
    const ok = speakText(text, language);
    if (!ok) {
      setTtsStatus('Browser speech unavailable; trying server MP3...');
      const blob = await api.synthesizeTtsMp3({ text, lang: language });
      if (blob) {
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        new Audio(url).play().catch(() => {});
        setTtsStatus('Playing server MP3 (gTTS).');
      } else {
        setTtsStatus('TTS audio unavailable offline.');
      }
    }
  };

  const downloadMp3 = async (text, language = lang) => {
    setTtsStatus('Generating MP3...');
    const blob = await api.synthesizeTtsMp3({ text, lang: language });
    if (!blob) {
      setTtsStatus('MP3 download requires internet access for gTTS.');
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `isl_speech_${language}.mp3`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    setTtsStatus('MP3 downloaded!');
  };

  const handleTranslate = async (textArg, langArg) => {
    const t = (textArg ?? txText).trim();
    const l = langArg ?? txLang;
    if (!t) return;
    setTxLoading(true);
    setTxError('');
    setIsPlayingSeq(false);
    setPlayingIdx(0);
    try {
      const res = await api.translateTextToIsl({ text: t, language: l });
      setTxResult(res);
      if (res.sequence?.length > 0) setIsPlayingSeq(true);
      appendLog(t, 'Text→ISL');
    } catch (err) {
      setTxError(err.message || 'Translation failed.');
    } finally {
      setTxLoading(false);
    }
  };

  const toggleVoiceInput = () => {
    const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SR) {
      setTxError('Speech recognition is not supported in this browser. Type your message directly.');
      return;
    }
    if (listening && recRef.current) {
      recRef.current.stop();
      setListening(false);
      return;
    }
    try {
      const rec = new SR();
      rec.lang = txLang === 'hi' ? 'hi-IN' : txLang === 'kn' ? 'kn-IN' : 'en-IN';
      rec.interimResults = false;
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          setTxText(transcript);
          handleTranslate(transcript, txLang);
        }
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      recRef.current = rec;
      rec.start();
      setListening(true);
      setTxError('');
    } catch {
      setListening(false);
    }
  };

  const filteredPhrases = (hospData?.phrases || []).filter((p) => {
    if (hospCat !== 'all' && p.category !== hospCat) return false;
    if (hospUrgency !== 'all' && p.urgency !== hospUrgency) return false;
    if (hospQuery.trim()) {
      const q = hospQuery.trim().toLowerCase();
      const hay = `${p.english} ${p.hindi} ${p.kannada} ${p.sign_sequence}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const activeStep = txResult?.sequence?.[playingIdx] || null;
  const selectedPainObj = PAIN_FACES.find((p) => p.score === painScore) || PAIN_FACES[0];
  const areaObj = (hospData?.body_areas || []).find((a) => a.id === selectedArea);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="card-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700 ring-1 ring-rose-200">
              <MessageSquareText className="h-3.5 w-3.5" />
              Mehek’s ISL Connect + Ananya’s Text-to-ISL Engine
            </div>
            <h1 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Communication &amp; Hospital Hub
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Connected end-to-end with Live Recognition: build sentences from signs, convert text/speech into ISL video sequences, or use dedicated Hospital Communication Mode.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
            >
              {LANG_OPTIONS.map((o) => (
                <option key={o.code} value={o.code}>
                  Speech: {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            onClick={() => setActiveTab('builder')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === 'builder' ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            1. Sign → Text &amp; Speech Builder
          </button>
          <button
            onClick={() => setActiveTab('translator')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === 'translator' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            2. Text / Speech → ISL Player
          </button>
          <button
            onClick={() => setActiveTab('hospital')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === 'hospital' ? 'bg-rose-600 text-white' : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100'
            }`}
          >
            <HeartPulse className="h-3.5 w-3.5" />
            3. Hospital Mode (115 Phrases + Pain Scale)
          </button>
        </div>
      </div>

      {/* TAB 1: SIGN -> TEXT & SPEECH BUILDER */}
      {activeTab === 'builder' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="card-surface space-y-4 p-6 lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-slate-900">
                Active Sentence Buffer (Connected to Live Recognition)
              </h2>
              <button
                onClick={() => onNavigate && onNavigate('live')}
                className="text-xs font-bold text-sky-700 hover:underline"
              >
                Open Camera →
              </button>
            </div>

            <textarea
              value={sharedSentence}
              onChange={(e) => onSharedSentenceChange && onSharedSentenceChange(e.target.value)}
              placeholder="Recognized signs from Live Recognition appear here automatically, or type directly..."
              rows={4}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-lg font-bold text-slate-900 outline-none focus:border-sky-400 focus:bg-white focus:ring-2 focus:ring-sky-100"
            />

            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => {
                  speakWithFallback(sharedSentence, lang);
                  appendLog(sharedSentence, 'Sign→Speech');
                }}
                disabled={!sharedSentence.trim()}
                className="btn-primary"
              >
                <Volume2 className="h-4 w-4" />
                Speak Sentence
              </button>
              <button
                onClick={() => downloadMp3(sharedSentence, lang)}
                disabled={!sharedSentence.trim()}
                className="btn-secondary"
              >
                <Download className="h-4 w-4" />
                Download MP3
              </button>
              <button
                onClick={() => {
                  if (!sharedSentence.trim()) return;
                  setTxText(sharedSentence);
                  setTxLang(lang);
                  setActiveTab('translator');
                  handleTranslate(sharedSentence, lang);
                }}
                disabled={!sharedSentence.trim()}
                className="btn-secondary"
              >
                <Film className="h-4 w-4" />
                Preview as ISL
              </button>
              <button
                onClick={() => onSharedSentenceChange && onSharedSentenceChange('')}
                disabled={!sharedSentence}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-40"
              >
                <Trash2 className="h-4 w-4" />
                Clear
              </button>
            </div>
            {ttsStatus && <p className="text-xs font-medium text-sky-700">{ttsStatus}</p>}

            {/* Quick word adder */}
            <div className="border-t border-slate-100 pt-4">
              <div className="mb-2 text-xs font-bold uppercase text-slate-500">Quick Append Words</div>
              <div className="flex flex-wrap gap-1.5">
                {['HELP', 'DOCTOR', 'PAIN', 'WATER', 'PLEASE', 'THANK YOU', 'YES', 'NO', 'HELLO', 'STOP', 'EMERGENCY', 'CALL'].map((w) => (
                  <button
                    key={w}
                    onClick={() =>
                      onSharedSentenceChange &&
                      onSharedSentenceChange(sharedSentence ? `${sharedSentence.trim()} ${w}` : w)
                    }
                    className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-sky-100 hover:text-sky-800"
                  >
                    + {w}
                  </button>
                ))}
              </div>
              <div className="mt-3 flex gap-2">
                <input
                  value={localInput}
                  onChange={(e) => setLocalInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && localInput.trim()) {
                      onSharedSentenceChange &&
                        onSharedSentenceChange(sharedSentence ? `${sharedSentence.trim()} ${localInput.trim()}` : localInput.trim());
                      setLocalInput('');
                    }
                  }}
                  placeholder="Add custom word..."
                  className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-sky-400"
                />
                <button
                  onClick={() => {
                    if (!localInput.trim()) return;
                    onSharedSentenceChange &&
                      onSharedSentenceChange(sharedSentence ? `${sharedSentence.trim()} ${localInput.trim()}` : localInput.trim());
                    setLocalInput('');
                  }}
                  className="btn-secondary text-xs"
                >
                  Append
                </button>
              </div>
            </div>
          </div>

          <div className="card-surface space-y-3 p-6 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">Communication History</h3>
              {commLog.length > 0 && (
                <button
                  onClick={() => {
                    setCommLog([]);
                    localStorage.removeItem(COMM_LOG_KEY);
                  }}
                  className="text-xs font-semibold text-rose-600 hover:underline"
                >
                  Clear Log
                </button>
              )}
            </div>
            {commLog.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
                Spoken or translated messages will appear here for quick replay.
              </p>
            ) : (
              <div className="max-h-80 space-y-2 overflow-y-auto">
                {commLog.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-bold text-slate-900">{item.text}</div>
                      <div className="text-[10px] text-slate-500">
                        {item.source} • {item.timestamp}
                      </div>
                    </div>
                    <button
                      onClick={() => speakWithFallback(item.text, item.lang || 'en')}
                      className="rounded-lg p-1.5 text-sky-700 hover:bg-sky-100"
                      title="Replay speech"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: TEXT / SPEECH -> ISL PLAYER */}
      {activeTab === 'translator' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="card-surface space-y-4 p-6 lg:col-span-5">
            <h2 className="text-base font-extrabold text-slate-900">Enter Text or Speak</h2>
            <select
              value={txLang}
              onChange={(e) => setTxLang(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
              <option value="kn">ಕನ್ನಡ (Kannada)</option>
            </select>
            <textarea
              rows={3}
              value={txText}
              onChange={(e) => setTxText(e.target.value)}
              placeholder="Type a message (e.g., Hello, please call doctor, water)..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-indigo-400 focus:bg-white"
            />
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => handleTranslate()}
                disabled={txLoading || !txText.trim()}
                className="btn-primary flex-1"
              >
                <Send className="h-4 w-4" />
                {txLoading ? 'Translating...' : 'Translate to ISL'}
              </button>
              <button
                onClick={toggleVoiceInput}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${
                  listening
                    ? 'bg-rose-600 text-white animate-pulse'
                    : 'border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                }`}
              >
                {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                {listening ? 'Listening...' : 'Speak'}
              </button>
              <button
                onClick={() => {
                  setTxText('');
                  setTxResult(null);
                  setIsPlayingSeq(false);
                }}
                className="btn-secondary"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
            {txError && <p className="text-xs font-semibold text-rose-600">{txError}</p>}

            <div className="border-t border-slate-100 pt-3">
              <div className="mb-2 text-[11px] font-bold uppercase text-slate-500">Try Examples</div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Hello doctor help',
                  'Good morning thank you',
                  'Please call police',
                  'Water food medicine',
                  'Where hospital',
                ].map((ex) => (
                  <button
                    key={ex}
                    onClick={() => {
                      setTxText(ex);
                      handleTranslate(ex, 'en');
                    }}
                    className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-indigo-100 hover:text-indigo-800"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>

            {txResult && (
              <div className="rounded-xl bg-indigo-50/70 p-3 text-xs ring-1 ring-indigo-100">
                <div className="font-bold text-indigo-900">ISL Gloss Sequence:</div>
                <div className="mt-1 font-mono text-indigo-700">{txResult.gloss_sentence || '—'}</div>
                <div className="mt-2 flex flex-wrap gap-2 text-[10px] font-semibold text-slate-600">
                  <span>🎥 {txResult.coverage?.video_backed || 0} videos</span>
                  <span>🖼️ {txResult.coverage?.image_backed || 0} images</span>
                  <span>✋ {txResult.coverage?.fingerspelled_words || 0} fingerspelled</span>
                </div>
              </div>
            )}
          </div>

          <div className="card-surface space-y-4 p-6 lg:col-span-7">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">ISL Sign Sequence Player</h3>
              {txResult?.sequence?.length > 0 && (
                <button
                  onClick={() => {
                    if (!isPlayingSeq && playingIdx >= txResult.sequence.length - 1) setPlayingIdx(0);
                    setIsPlayingSeq((v) => !v);
                  }}
                  className="btn-secondary text-xs"
                >
                  {isPlayingSeq ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {isPlayingSeq ? 'Pause' : 'Play All'}
                </button>
              )}
            </div>

            {activeStep ? (
              <div className="space-y-3">
                {activeStep.video_url ? (
                  <div className="overflow-hidden rounded-2xl bg-slate-950">
                    <video
                      key={`${activeStep.token}-${playingIdx}`}
                      src={mediaUrl(activeStep.video_url)}
                      poster={mediaUrl(activeStep.image_url) || undefined}
                      controls
                      autoPlay
                      muted
                      playsInline
                      onEnded={() => {
                        if (isPlayingSeq && playingIdx + 1 < txResult.sequence.length) {
                          setPlayingIdx((i) => i + 1);
                        } else {
                          setIsPlayingSeq(false);
                        }
                      }}
                      className="aspect-video w-full object-contain"
                    />
                  </div>
                ) : activeStep.match_type === 'fingerspell' && activeStep.letters?.length > 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="mb-2 text-xs font-bold text-slate-600">
                      Fingerspell: {activeStep.token}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {activeStep.letters.map((ltr, idx) => (
                        <div key={idx} className="w-20 rounded-xl border border-slate-200 bg-white p-1.5 text-center shadow-sm">
                          <img
                            src={mediaUrl(ltr.alt_image_url || ltr.image_url)}
                            alt={ltr.letter}
                            className="h-16 w-full object-contain"
                          />
                          <div className="mt-0.5 text-xs font-extrabold text-slate-800">{ltr.letter}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : activeStep.image_url ? (
                  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <img src={mediaUrl(activeStep.image_url)} alt={activeStep.display_name} className="mx-auto h-56 object-contain" />
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-600">
                    <div className="font-bold text-slate-800">{activeStep.display_name}</div>
                    <p className="mt-1 text-xs">{activeStep.explanation}</p>
                  </div>
                )}

                <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
                  <span className="font-bold text-slate-900">Step {playingIdx + 1}: {activeStep.display_name}</span>
                  {activeStep.explanation && <span className="ml-2">— {activeStep.explanation}</span>}
                </div>

                {/* Clickable token strip */}
                <div className="flex flex-wrap gap-1.5">
                  {txResult.sequence.map((s, idx) => (
                    <button
                      key={`${s.token}-${idx}`}
                      onClick={() => {
                        setIsPlayingSeq(false);
                        setPlayingIdx(idx);
                      }}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                        idx === playingIdx
                          ? 'bg-indigo-600 text-white shadow'
                          : s.video_url
                          ? 'bg-sky-50 text-sky-800 ring-1 ring-sky-200'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {s.token}
                      {idx < txResult.sequence.length - 1 && <ArrowRight className="h-3 w-3 opacity-50" />}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
                Type a sentence on the left and click <strong>Translate to ISL</strong> to play signs.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: MEHEK'S HOSPITAL MODE */}
      {activeTab === 'hospital' && (
        <div className="space-y-6">
          {/* Rapid Emergency Broadcast Bar */}
          <div className="rounded-2xl border border-rose-200 bg-gradient-to-r from-rose-50 to-orange-50 p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-extrabold text-rose-800">
              <AlertTriangle className="h-5 w-5" />
              Rapid Emergency Patient Broadcast (One-Tap Alert + Voice)
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {QUICK_EMERGENCY_BROADCASTS.map((b) => (
                <button
                  key={b.id}
                  onClick={() => {
                    const msg = lang === 'hi' ? b.hi : lang === 'kn' ? b.kn : b.text;
                    setAlertBanner({ label: b.label, msg });
                    speakWithFallback(msg, lang);
                    appendLog(msg, 'Hospital Alert');
                  }}
                  className="rounded-xl bg-rose-600 px-4 py-3 text-left text-xs font-bold text-white shadow-sm transition hover:bg-rose-700"
                >
                  🚨 {b.label}
                </button>
              ))}
            </div>
            {alertBanner && (
              <div className="mt-3 flex items-center justify-between rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-rose-800 ring-1 ring-rose-300">
                <span>BROADCAST ACTIVE: {alertBanner.msg}</span>
                <button onClick={() => setAlertBanner(null)} className="text-rose-500 hover:underline">
                  Dismiss
                </button>
              </div>
            )}
          </div>

          {/* Interactive Pain Scale & Body Map */}
          <div className="card-surface p-6">
            <h2 className="text-base font-extrabold text-slate-900">
              Visual Pain Scale (0–10 Wong-Baker) &amp; Body Area Selector
            </h2>
            <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
              {PAIN_FACES.map((p) => (
                <button
                  key={p.score}
                  onClick={() => setPainScore(p.score)}
                  className={`rounded-2xl border p-3 text-center transition ${p.color} ${
                    painScore === p.score ? 'ring-2 ring-rose-500 scale-[1.03]' : 'opacity-80 hover:opacity-100'
                  }`}
                >
                  <div className="text-2xl">{p.emoji}</div>
                  <div className="mt-1 text-sm font-extrabold">{p.score}/10</div>
                  <div className="text-[11px] font-semibold">{p.label}</div>
                </button>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-500">Body Area:</span>
              {(hospData?.body_areas || []).map((a) => (
                <button
                  key={a.id}
                  onClick={() => setSelectedArea(a.id)}
                  className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                    selectedArea === a.id
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {a.label} ({a.hi} / {a.kn})
                </button>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-4 text-sm ring-1 ring-slate-200">
              <div>
                <span className="font-bold text-slate-900">Patient Report:</span>{' '}
                Pain level <strong>{painScore}/10 ({selectedPainObj.label})</strong> in{' '}
                <strong>{areaObj?.label || selectedArea}</strong>.
              </div>
              <button
                onClick={() => {
                  const text =
                    lang === 'hi'
                      ? `मेरे ${areaObj?.hi || selectedArea} में ${painScore} स्तर का दर्द है।`
                      : lang === 'kn'
                      ? `ನನಗೆ ${areaObj?.kn || selectedArea} ಭಾಗದಲ್ಲಿ ${painScore}/10 ನೋವು ಇದೆ.`
                      : `I have ${selectedPainObj.label.toLowerCase()} pain (${painScore} out of 10) in my ${areaObj?.label || selectedArea}.`;
                  speakWithFallback(text, lang);
                  appendLog(text, 'Pain Scale');
                }}
                className="btn-primary text-xs"
              >
                <Volume2 className="h-4 w-4" />
                Announce Pain Level
              </button>
            </div>
          </div>

          {/* 115 Clinical Phrases Browser */}
          <div className="card-surface space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Clinical Communication Phrases ({filteredPhrases.length} / {hospData?.total_all || 115})
                </h2>
                <p className="text-xs text-slate-500">
                  From Mehek’s ISL Connect dataset across 12 healthcare departments in English, Hindi &amp; Kannada.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  value={hospQuery}
                  onChange={(e) => setHospQuery(e.target.value)}
                  placeholder="Search phrases (e.g., oxygen, fever)..."
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-rose-400"
                />
                <select
                  value={hospCat}
                  onChange={(e) => setHospCat(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                >
                  <option value="all">All 12 Wards</option>
                  {(hospData?.categories || []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <select
                  value={hospUrgency}
                  onChange={(e) => setHospUrgency(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                >
                  <option value="all">All Urgency</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>
            </div>

            <div className="grid max-h-[540px] gap-3 overflow-y-auto pr-1 md:grid-cols-2">
              {filteredPhrases.slice(0, 60).map((p) => (
                <div
                  key={p.id}
                  className={`rounded-2xl border p-4 ${
                    p.urgency === 'High'
                      ? 'border-rose-200 bg-rose-50/40'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        p.urgency === 'High'
                          ? 'bg-rose-600 text-white'
                          : p.urgency === 'Medium'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {p.urgency} Urgency
                    </span>
                    <span className="text-[10px] font-semibold text-slate-500">{p.category_label}</span>
                  </div>
                  <div className="mt-2 text-sm font-bold text-slate-900">{p.english}</div>
                  <div className="mt-1 text-xs text-slate-600">
                    <strong>HI:</strong> {p.hindi}
                  </div>
                  <div className="text-xs text-slate-600">
                    <strong>KN:</strong> {p.kannada}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {String(p.sign_sequence || '')
                      .split('+')
                      .map((tok, idx) => (
                        <span
                          key={idx}
                          className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700"
                        >
                          {tok.trim()}
                        </span>
                      ))}
                  </div>
                  <div className="mt-3 flex gap-1.5">
                    <button
                      onClick={() => speakWithFallback(p.english, 'en')}
                      className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold hover:bg-sky-100"
                    >
                      🔊 EN
                    </button>
                    <button
                      onClick={() => speakWithFallback(p.hindi, 'hi')}
                      className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold hover:bg-sky-100"
                    >
                      🔊 HI
                    </button>
                    <button
                      onClick={() => speakWithFallback(p.kannada, 'kn')}
                      className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold hover:bg-sky-100"
                    >
                      🔊 KN
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {filteredPhrases.length > 60 && (
              <p className="text-center text-xs text-slate-500">
                Showing top 60 of {filteredPhrases.length} matches. Use search or ward filter to narrow down.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
