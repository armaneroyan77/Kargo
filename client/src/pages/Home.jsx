import { useEffect, useState } from 'react';
import { api, CATEGORY_ICONS, CATEGORY_KEYS, TYPE_KEYS } from '../api.js';
import { Rich, useI18n } from '../i18n.jsx';
import ListingCard, { CardSkeleton } from '../components/ListingCard.jsx';

export default function Home() {
  const { t } = useI18n();
  const [filters, setFilters] = useState({ q: '', type: '', category: '', city: '' });
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    // փոքր ուշացում, որ ամեն տառի վրա հարցում չուղարկի
    const t = setTimeout(() => {
      const params = new URLSearchParams(Object.entries(filters).filter(([, v]) => v));
      setLoading(true);
      setError('');
      api('/listings?' + params)
        .then(setItems)
        .catch((e) => setError(e.message))
        .finally(() => setLoading(false));
    }, 300);
    return () => clearTimeout(t);
  }, [filters]);

  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));
  const pick = (key, value) => setFilters((f) => ({ ...f, [key]: value }));
  const hasFilters = filters.q || filters.type || filters.category || filters.city;

  return (
    <>
      <section className="hero">
        <span className="hero-eyebrow"><span className="dot" /> {t('home.eyebrow')}</span>
        <h1>
          {t('home.titleA')} <span className="accent">{t('home.titleWork')}</span> {t('home.titleOr')} <span className="accent">{t('home.titleHelper')}</span> {t('home.titleB')}
        </h1>
        <p className="lead">{t('home.lead')}</p>

        <div className="search">
          <label className="search-field">
            <span className="icon" aria-hidden>🔍</span>
            <input type="search" aria-label={t('home.searchLabel')} placeholder={t('home.searchPlaceholder')} value={filters.q} onChange={set('q')} />
          </label>
          <label className="search-field city">
            <span className="icon" aria-hidden>📍</span>
            <input aria-label={t('home.city')} placeholder={t('home.city')} value={filters.city} onChange={set('city')} />
          </label>
        </div>
      </section>

      <div className="chips" role="group" aria-label={t('home.categories')}>
        <button aria-pressed={filters.category === ''} className={filters.category === '' ? 'chip active' : 'chip'} onClick={() => pick('category', '')}>
          <span className="emoji">🌐</span> {t('home.all')}
        </button>
        {CATEGORY_KEYS.map((k) => (
          <button key={k} aria-pressed={filters.category === k} className={filters.category === k ? 'chip active' : 'chip'} onClick={() => pick('category', k)}>
            <span className="emoji">{CATEGORY_ICONS[k]}</span> {t(`cat.${k}`)}
          </button>
        ))}
      </div>

      <div className="toolbar">
        <div className="segmented" role="group" aria-label={t('home.typeLabel')}>
          <button aria-pressed={filters.type === ''} className={filters.type === '' ? 'active' : ''} onClick={() => pick('type', '')}>{t('home.all')}</button>
          {TYPE_KEYS.map((k) => (
            <button key={k} aria-pressed={filters.type === k} className={filters.type === k ? 'active' : ''} onClick={() => pick('type', k)}>
              {k === 'need' ? '🙋 ' : '💪 '}
              {t(`type.${k}`)}
            </button>
          ))}
        </div>
        {!loading && (
          <span className="result-count" aria-live="polite">
            <Rich text={t('home.found', { n: items.length })} />
          </span>
        )}
      </div>

      {error && <div className="alert" role="alert">{error}</div>}
      {loading ? (
        <div className="grid">
          {Array.from({ length: 6 }, (_, i) => <CardSkeleton key={i} />)}
        </div>
      ) : items.length === 0 ? (
        <div className="empty">
          <span className="big">🔎</span>
          <strong>{t('home.emptyTitle')}</strong>
          <p>{t('home.emptyText')}</p>
          {hasFilters && (
            <button className="btn" onClick={() => setFilters({ q: '', type: '', category: '', city: '' })}>
              {t('home.clearFilters')}
            </button>
          )}
        </div>
      ) : (
        <div className="grid">
          {items.map((l, i) => (
            <ListingCard key={l._id} listing={l} index={i} />
          ))}
        </div>
      )}

      <section className="how" aria-labelledby="how-title">
        <h2 id="how-title">{t('home.howTitle')}</h2>
        <p>{t('home.howSub')}</p>
        <div className="how-grid">
          {[
            ['📝', t('home.how1Title'), t('home.how1Text')],
            ['🔍', t('home.how2Title'), t('home.how2Text')],
            ['📞', t('home.how3Title'), t('home.how3Text')],
          ].map(([icon, title, text], i) => (
            <div key={i} className="how-card">
              <span className="num" aria-hidden>0{i + 1}</span>
              <div className="h-icon" aria-hidden>{icon}</div>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
