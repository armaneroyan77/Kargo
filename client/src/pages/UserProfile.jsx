import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, CATEGORY_ICONS } from '../api.js';
import { useI18n } from '../i18n.jsx';
import { useAuth } from '../auth.jsx';
import ReportButton from '../components/ReportButton.jsx';
import BackButton from '../components/BackButton.jsx';
import Avatar from '../components/Avatar.jsx';
import ListingCard from '../components/ListingCard.jsx';
import { CONTACT_ICONS } from '../contact.js';

export default function UserProfile() {
  const { id } = useParams();
  const { t, locale, place } = useI18n();
  const { user: me } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setData(null);
    setError('');
    api(`/users/${id}`)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [id]);

  if (error)
    return (
      <div className="alert" role="alert">
        {error}
      </div>
    );
  if (!data) return <p className="muted">{t('detail.loading')}</p>;

  const { user, listings } = data;
  const since = new Date(user.createdAt).toLocaleDateString(locale, { month: 'long', year: 'numeric' });

  return (
    <>
      <BackButton fallback="/" />
      <section className="panel profile-card">
        <Avatar name={user.name} src={user.avatar} size="xl" />
        <div className="profile-info">
          <h1>{user.name}</h1>
          <div className="meta-list">
            {place(user) && <span className="meta">📍 {place(user)}</span>}
            {user.createdAt && <span className="meta">🗓 {t('user.memberSince', { date: since })}</span>}
          </div>
          {user.bio && <p className="pre profile-bio">{user.bio}</p>}
          {me?.id !== user.id && (
            <div>
              <ReportButton targetType="user" targetId={user.id} />
            </div>
          )}

          {user.skills.length > 0 && (
            <div className="profile-row">
              <span className="profile-row-label">{t('user.skills')}</span>
              <div className="tag-list">
                {user.skills.map((k) => (
                  <span key={k} className="tag">
                    {CATEGORY_ICONS[k]} {t(`cat.${k}`)}
                  </span>
                ))}
              </div>
            </div>
          )}
          {user.contactMethods.length > 0 && (
            <div className="profile-row">
              <span className="profile-row-label">{t('user.contactVia')}</span>
              <div className="tag-list">
                {user.contactMethods.map((m) => (
                  <span key={m} className="tag">
                    {CONTACT_ICONS[m]} {t(`contact.${m}`)}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <div className="page-head" style={{ marginTop: 32 }}>
        <h2 className="section-title">
          {t('user.listings')} <span className="count-pill">{listings.length}</span>
        </h2>
      </div>
      {listings.length === 0 ? (
        <div className="empty">
          <span className="big">📭</span>
          <strong>{t('user.noListings')}</strong>
        </div>
      ) : (
        <div className="grid">
          {listings.map((l, i) => (
            <ListingCard key={l._id} listing={l} index={i} />
          ))}
        </div>
      )}
    </>
  );
}
