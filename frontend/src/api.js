const API_BASE = `${import.meta.env.VITE_API_BASE_URL || ''}/api`;

const API_ORIGIN = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export function mediaUrl(path) {
  if (!path) return '';
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_ORIGIN}${path.startsWith('/') ? path : `/${path}`}`;
}

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      message = err.detail || err.error || message;
    } catch {
      // ignore json parse failure
    }
    throw new Error(message);
  }
  return res.json();
}

export const api = {
  health: () => request('/health'),
  diagnostics: () => request('/diagnostics'),
  modelInfo: () => request('/model/info'),
  languages: () => request('/languages'),
  priorityAudit: () => request('/priority-audit'),
  library: ({ q = '', category = 'all', liveOnly = false, mediaOnly = false } = {}) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (category && category !== 'all') params.set('category', category);
    if (liveOnly) params.set('live_only', 'true');
    if (mediaOnly) params.set('media_only', 'true');
    const qs = params.toString();
    return request(`/library${qs ? `?${qs}` : ''}`);
  },
  learningModules: () => request('/learning/modules'),
  hospitalPhrases: ({ q = '', category = 'all', urgency = 'all' } = {}) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (category && category !== 'all') params.set('category', category);
    if (urgency && urgency !== 'all') params.set('urgency', urgency);
    const qs = params.toString();
    return request(`/communication/hospital-phrases${qs ? `?${qs}` : ''}`);
  },
  translateTextToIsl: ({ text, language = 'en' }) =>
    request('/communication/translate', {
      method: 'POST',
      body: JSON.stringify({ text, language }),
    }),
  synthesizeTtsMp3: async ({ text, lang = 'en' }) => {
    const res = await fetch(`${API_BASE}/communication/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, lang }),
    });
    if (!res.ok) return null;
    return res.blob();
  },
  attributions: () => request('/attributions'),
  reset: () => request('/reset', { method: 'POST' }),
  resetBuffer: () => request('/reset', { method: 'POST' }),
  predict: (payload) =>
    request('/predict', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
