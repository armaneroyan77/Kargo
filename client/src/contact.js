export const CONTACT_METHODS = ['whatsapp', 'viber', 'telegram'];

export const CONTACT_ICONS = { whatsapp: '🟢', viber: '🟣', telegram: '✈️' };

// Հղումներ՝ գրելու համար տվյալ համարին (+374 91 123456 → 37491123456)
export function contactLink(method, phone = '') {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return null;
  switch (method) {
    case 'whatsapp':
      return `https://wa.me/${digits}`;
    case 'viber':
      return `viber://chat?number=%2B${digits}`;
    case 'telegram':
      return `https://t.me/+${digits}`;
    default:
      return null;
  }
}
