import { useEffect, useState } from 'react';
import { api, CATEGORIES, CATEGORY_ICONS, TYPES } from '../api.js';
import ListingCard, { CardSkeleton } from '../components/ListingCard.jsx';

export default function Home() {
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
        <span className="hero-eyebrow"><span className="dot" /> Նոր հայտարարություններ ամեն օր</span>
        <h1>
          Գտիր <span className="accent">աշխատանք</span> կամ <span className="accent">օգնական</span> քո կողքին
        </h1>
        <p className="lead">Բանվորական աշխատանք, կենդանիների խնամք, վարորդներ, բեռնափոխադրում և ավելին</p>

        <div className="search">
          <label className="search-field">
            <span className="icon" aria-hidden>🔍</span>
            <input type="search" aria-label="Որոնել հայտարարություններ" placeholder="Ի՞նչ եք փնտրում..." value={filters.q} onChange={set('q')} />
          </label>
          <label className="search-field city">
            <span className="icon" aria-hidden>📍</span>
            <input aria-label="Քաղաք" placeholder="Քաղաք" value={filters.city} onChange={set('city')} />
          </label>
        </div>
      </section>

      <div className="chips" role="group" aria-label="Կատեգորիաներ">
        <button aria-pressed={filters.category === ''} className={filters.category === '' ? 'chip active' : 'chip'} onClick={() => pick('category', '')}>
          <span className="emoji">🌐</span> Բոլորը
        </button>
        {Object.entries(CATEGORIES).map(([k, v]) => (
          <button key={k} aria-pressed={filters.category === k} className={filters.category === k ? 'chip active' : 'chip'} onClick={() => pick('category', k)}>
            <span className="emoji">{CATEGORY_ICONS[k]}</span> {v}
          </button>
        ))}
      </div>

      <div className="toolbar">
        <div className="segmented" role="group" aria-label="Հայտարարության տեսակ">
          <button aria-pressed={filters.type === ''} className={filters.type === '' ? 'active' : ''} onClick={() => pick('type', '')}>Բոլորը</button>
          {Object.entries(TYPES).map(([k, v]) => (
            <button key={k} aria-pressed={filters.type === k} className={filters.type === k ? 'active' : ''} onClick={() => pick('type', k)}>
              {k === 'need' ? '🙋 ' : '💪 '}
              {v}
            </button>
          ))}
        </div>
        {!loading && (
          <span className="result-count" aria-live="polite">
            Գտնվել է <strong>{items.length}</strong> հայտարարություն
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
          <strong>Հայտարարություններ չեն գտնվել</strong>
          <p>Փորձեք փոխել որոնման պայմանները</p>
          {hasFilters && (
            <button className="btn" onClick={() => setFilters({ q: '', type: '', category: '', city: '' })}>
              Մաքրել ֆիլտրերը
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
        <h2 id="how-title">Ինչպե՞ս է աշխատում</h2>
        <p>Երեք պարզ քայլ՝ աշխատանք կամ օգնական գտնելու համար</p>
        <div className="how-grid">
          {[
            ['📝', 'Տեղադրեք հայտարարություն', 'Գրեք, թե ինչ է պետք կամ ինչ եք առաջարկում։ Դա ընդամենը մեկ րոպե է։'],
            ['🔍', 'Գտեք իրար', 'Որոնեք ըստ կատեգորիայի և քաղաքի, կարդացեք մանրամասները։'],
            ['📞', 'Զանգեք և պայմանավորվեք', 'Կապվեք անմիջապես՝ առանց միջնորդի և վճարի։'],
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
