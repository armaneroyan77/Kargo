import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import ListingCard, { CardSkeleton } from '../components/ListingCard.jsx';

export default function MyListings() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/my/listings').then(setItems).catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="alert">{error}</div>;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Իմ հայտարարությունները</h1>
          {items && <span className="muted">{items.length} հայտարարություն</span>}
        </div>
        <Link to="/new" className="btn btn-primary">+ Նոր հայտարարություն</Link>
      </div>

      {!items ? (
        <div className="grid">
          {Array.from({ length: 3 }, (_, i) => <CardSkeleton key={i} />)}
        </div>
      ) : items.length === 0 ? (
        <div className="empty">
          <span className="big">📭</span>
          <strong>Դեռ հայտարարություն չունեք</strong>
          <p>Տեղադրեք առաջինը՝ դա ընդամենը մեկ րոպե է</p>
          <Link to="/new" className="btn btn-primary">Ավելացնել առաջինը</Link>
        </div>
      ) : (
        <div className="grid">
          {items.map((l, i) => (
            <ListingCard key={l._id} listing={l} index={i} />
          ))}
        </div>
      )}
    </>
  );
}
