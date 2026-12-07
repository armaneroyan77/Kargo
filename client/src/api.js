import { getLang, translate } from './i18n.jsx';

export const CATEGORY_KEYS = ['labor', 'pets', 'driver', 'moving', 'other'];
export const TYPE_KEYS = ['need', 'offer'];
export const REGION_KEYS = [
  'yerevan',
  'aragatsotn',
  'ararat',
  'armavir',
  'gegharkunik',
  'kotayk',
  'lori',
  'shirak',
  'syunik',
  'tavush',
  'vayots_dzor',
];

const DAY = 24 * 60 * 60 * 1000;

// active | closed | expired, և քանի օր է մնացել
export function listingState(listing) {
  // մոդերատորը թաքցրել է կամ տերը արգելափակված է
  if (listing.hidden || listing.ownerBanned) return { state: 'hidden', daysLeft: 0 };
  if (listing.status === 'closed') return { state: 'closed', daysLeft: 0 };
  const left = listing.expiresAt ? Math.ceil((new Date(listing.expiresAt) - Date.now()) / DAY) : 30;
  return left > 0 ? { state: 'active', daysLeft: left } : { state: 'expired', daysLeft: 0 };
}

export async function api(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem('token');
  const res = await fetch('/api' + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'Accept-Language': getLang(),
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || translate(getLang(), 'error.generic'));
    err.status = res.status;
    throw err;
  }
  return data;
}

export const CATEGORY_ICONS = {
  labor: '🔨',
  pets: '🐾',
  driver: '🚗',
  moving: '📦',
  other: '✨',
};

export const initials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase() || '?';
