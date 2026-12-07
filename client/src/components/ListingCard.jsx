import { Link } from 'react-router-dom';
import { CATEGORY_ICONS, listingState } from '../api.js';
import { useI18n } from '../i18n.jsx';

export function StatusBadge({ listing }) {
  const { t } = useI18n();
  const { state, daysLeft } = listingState(listing);
  return (
    <span className={`status status-${state}`}>
      {t(`status.${state}`)}
      {state === 'active' && <span className="status-days"> · {t('status.daysLeft', { n: daysLeft })}</span>}
    </span>
  );
}

export default function ListingCard({ listing, index = 0, showStatus = false }) {
  const { t, formatPrice, formatDate, place } = useI18n();
  const where = place(listing);
  const inactive = showStatus && listingState(listing).state !== 'active';
  return (
    <Link
      to={`/listings/${listing._id}`}
      className={inactive ? 'card card-inactive' : 'card'}
      style={{ animationDelay: `${Math.min(index, 12) * 40}ms` }}
    >
      <div className="card-top">
        <span className="cat">
          <span className="cat-icon">{CATEGORY_ICONS[listing.category]}</span>
          {t(`cat.${listing.category}`)}
        </span>
        <span className={`badge badge-${listing.type}`}>{t(`type.${listing.type}`)}</span>
      </div>
      <h3>{listing.title}</h3>
      {listing.description && <p className="card-desc">{listing.description}</p>}
      {showStatus && <StatusBadge listing={listing} />}
      <div className="card-bottom">
        <span className="card-price">{formatPrice(listing)}</span>
        <span className="card-meta">
          {where && (
            <span className="card-place" title={where}>
              📍 {where}
            </span>
          )}
          <span className="card-date">{formatDate(listing.createdAt)}</span>
        </span>
      </div>
    </Link>
  );
}

export function CardSkeleton() {
  return (
    <div className="card skeleton">
      <div className="card-top">
        <div className="sk" style={{ width: 140, height: 38, borderRadius: 12 }} />
        <div className="sk" style={{ width: 80, height: 24, borderRadius: 999 }} />
      </div>
      <div className="sk" style={{ width: '80%', height: 20 }} />
      <div className="sk" style={{ width: '100%', height: 14 }} />
      <div className="sk" style={{ width: '60%', height: 14 }} />
    </div>
  );
}
