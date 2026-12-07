import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import ListingCard, { CardSkeleton } from '../components/ListingCard.jsx';
import { useI18n } from '../i18n.jsx';

export default function MyListings() {
  const { t } = useI18n();
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/my/listings')
      .then(setItems)
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="alert">{error}</div>;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t('my.title')}</h1>
          {items && <span className="muted">{t('my.count', { n: items.length })}</span>}
        </div>
        <Link to="/new" className="btn btn-primary">
          {t('my.new')}
        </Link>
      </div>

      {!items ? (
        <div className="grid">
          {Array.from({ length: 3 }, (_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="empty">
          <span className="big">📭</span>
          <strong>{t('my.emptyTitle')}</strong>
          <p>{t('my.emptyText')}</p>
          <Link to="/new" className="btn btn-primary">
            {t('my.addFirst')}
          </Link>
        </div>
      ) : (
        <div className="grid">
          {items.map((l, i) => (
            <ListingCard key={l._id} listing={l} index={i} showStatus />
          ))}
        </div>
      )}
    </>
  );
}
