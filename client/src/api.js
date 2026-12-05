export const CATEGORIES = {
  labor: 'Բանվորական աշխատանք',
  pets: 'Կենդանիների խնամք',
  driver: 'Վարորդ',
  moving: 'Բեռնափոխադրում',
  other: 'Այլ',
};

export const TYPES = {
  need: 'Պետք է',
  offer: 'Առաջարկում եմ',
};

export async function api(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem('token');
  const res = await fetch('/api' + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Ինչ-որ բան սխալ գնաց');
  return data;
}

export const formatPrice = (p) =>
  p == null ? 'Պայմանագրային' : new Intl.NumberFormat('hy-AM').format(p) + ' ֏';

export const formatDate = (d) =>
  new Date(d).toLocaleDateString('hy-AM', { day: 'numeric', month: 'short', year: 'numeric' });

export const CATEGORY_ICONS = {
  labor: '🔨',
  pets: '🐾',
  driver: '🚗',
  moving: '📦',
  other: '✨',
};

export const initials = (name = '') =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
