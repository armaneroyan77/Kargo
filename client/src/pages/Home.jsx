import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, CATEGORY_ICONS, CATEGORY_KEYS, TYPE_KEYS } from '../api.js';
import { Rich, useI18n } from '../i18n.jsx';
import ListingCard, { CardSkeleton } from '../components/ListingCard.jsx';
import RegionSelect from '../components/RegionSelect.jsx';

const EMPTY_FILTERS = { q: '', type: '', category: '', region: '' };
const toParams = (filters, page) =>
  new URLSearchParams([...Object.entries(filters).filter(([, v]) => v), ['page', String(page)]]);
// ֆիլտրերը կարդում ենք URL-ից (?q=&type=&category=&region=), որ «Հետ»-ով վերադառնալիս պահպանվեն
const readFilters = (params) => Object.fromEntries(Object.keys(EMPTY_FILTERS).map((k) => [k, params.get(k) || '']));

export default function Home() {
  const { t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = readFilters(searchParams);
  // effect-ի համար՝ կայուն արժեք (filters օբյեկտը ամեն render-ի նորն է)
  const filtersKey = toParams(filters, 1).toString();
  // URL-ը թարմացնում ենք replace-ով, որ ամեն տառ պատմության մեջ նոր քայլ չդառնա
  const setFilters = (update) =>
    setSearchParams(
      (prev) => {
        const next = typeof update === 'function' ? update(readFilters(prev)) : update;
        return new URLSearchParams(Object.entries(next).filter(([, v]) => v));
      },
      { replace: true }
    );
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let stale = false; // հին պատասխանը չպետք է ծածկի նորը
    // փոքր ուշացում, որ ամեն տառի վրա հարցում չուղարկի
    const timer = setTimeout(() => {
      setLoading(true);
      setError('');
      api('/listings?' + toParams(filters, 1))
        .then((d) => {
          if (stale) return;
          setItems(d.items);
          setTotal(d.total);
          setPage(1);
          setHasMore(d.hasMore);
        })
        .catch((e) => !stale && setError(e.message))
        .finally(() => !stale && setLoading(false));
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [filtersKey]);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const d = await api('/listings?' + toParams(filters, page + 1));
      setItems((prev) => [...prev, ...d.items.filter((n) => !prev.some((p) => p._id === n._id))]);
      // total-ը գալիս է միայն 1-ին էջում (հաջորդներում՝ null), ուստի պահում ենք եղածը
      if (d.total != null) setTotal(d.total);
      setPage(page + 1);
      setHasMore(d.hasMore);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoadingMore(false);
    }
  };

  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));
  const pick = (key, value) => setFilters((f) => ({ ...f, [key]: value }));
  const hasFilters = filters.q || filters.type || filters.category || filters.region;

  return (
    <>
      <section className="hero">
        <span className="hero-eyebrow">
          <span className="dot" /> {t('home.eyebrow')}
        </span>
        <h1>
          {t('home.titleA')} <span className="accent">{t('home.titleWork')}</span> {t('home.titleOr')}{' '}
          <span className="accent">{t('home.titleHelper')}</span> {t('home.titleB')}
        </h1>
        <p className="lead">{t('home.lead')}</p>

        <div className="search">
          <label className="search-field">
            <span className="icon" aria-hidden>
              🔍
            </span>
            <input
              type="search"
              aria-label={t('home.searchLabel')}
              placeholder={t('home.searchPlaceholder')}
              value={filters.q}
              onChange={set('q')}
            />
          </label>
          <label className="search-field city">
            <span className="icon" aria-hidden>
              📍
            </span>
            <RegionSelect
              aria-label={t('region.label')}
              placeholder={t('region.all')}
              value={filters.region}
              onChange={set('region')}
            />
          </label>
        </div>
        <p className="search-hint">{t('home.searchHint')}</p>
      </section>

      <div className="chips" role="group" aria-label={t('home.categories')}>
        <button
          aria-pressed={filters.category === ''}
          className={filters.category === '' ? 'chip active' : 'chip'}
          onClick={() => pick('category', '')}
        >
          <span className="emoji">🌐</span> {t('home.all')}
        </button>
        {CATEGORY_KEYS.map((k) => (
          <button
            key={k}
            aria-pressed={filters.category === k}
            className={filters.category === k ? 'chip active' : 'chip'}
            onClick={() => pick('category', k)}
          >
            <span className="emoji">{CATEGORY_ICONS[k]}</span> {t(`cat.${k}`)}
          </button>
        ))}
      </div>

      <div className="toolbar">
        <div className="segmented" role="group" aria-label={t('home.typeLabel')}>
          <button
            aria-pressed={filters.type === ''}
            className={filters.type === '' ? 'active' : ''}
            onClick={() => pick('type', '')}
          >
            {t('home.all')}
          </button>
          {TYPE_KEYS.map((k) => (
            <button
              key={k}
              aria-pressed={filters.type === k}
              className={filters.type === k ? 'active' : ''}
              onClick={() => pick('type', k)}
            >
              {k === 'need' ? '🙋 ' : '💪 '}
              {t(`type.${k}`)}
            </button>
          ))}
        </div>
        {!loading && (
          <span className="result-count" aria-live="polite">
            <Rich text={t('home.found', { n: total })} />
          </span>
        )}
      </div>

      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}
      {loading ? (
        <div className="grid">
          {Array.from({ length: 6 }, (_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="empty">
          <span className="big">🔎</span>
          <strong>{t('home.emptyTitle')}</strong>
          <p>{t('home.emptyText')}</p>
          {hasFilters && (
            <button className="btn" onClick={() => setFilters(EMPTY_FILTERS)}>
              {t('home.clearFilters')}
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid">
            {items.map((l, i) => (
              <ListingCard key={l._id} listing={l} index={i % 20} />
            ))}
          </div>
          {hasMore && (
            <div className="load-more">
              <button className="btn" onClick={loadMore} disabled={loadingMore}>
                {loadingMore ? '...' : t('home.loadMore')}
              </button>
            </div>
          )}
        </>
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
              <span className="num" aria-hidden>
                0{i + 1}
              </span>
              <div className="h-icon" aria-hidden>
                {icon}
              </div>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
