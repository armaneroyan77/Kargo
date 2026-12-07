import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, CATEGORY_ICONS, initials, listingState } from '../api.js';
import { StatusBadge } from '../components/ListingCard.jsx';
import Avatar from '../components/Avatar.jsx';
import { CONTACT_ICONS, contactLink } from '../contact.js';
import { useI18n } from '../i18n.jsx';
import BackButton from '../components/BackButton.jsx';
import { useAuth } from '../auth.jsx';
import ReportButton from '../components/ReportButton.jsx';

export default function ListingDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { t, formatDate, formatPrice, place } = useI18n();
  const navigate = useNavigate();
  const [listing, setListing] = useState(null);
  const [owner, setOwner] = useState({ avatar: '', contactMethods: [] });
  const [comments, setComments] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  // հեռախոսը բեռնվում է միայն «Ցույց տալ համարը» սեղմելիս (scraping-ի դեմ)
  const [phone, setPhone] = useState('');
  const [phoneBusy, setPhoneBusy] = useState(false);
  const [phoneError, setPhoneError] = useState('');

  useEffect(() => {
    setPhone('');
    setPhoneError('');
    api(`/listings/${id}`)
      .then((d) => {
        setListing(d.listing);
        if (d.owner) setOwner(d.owner);
        setComments(d.comments);
      })
      .catch((e) => setError(e.message));
  }, [id]);

  if (error && !listing)
    return (
      <div className="alert" role="alert">
        {error}
      </div>
    );
  if (!listing) return <p className="muted">{t('detail.loading')}</p>;

  const isOwner = user && user.id === listing.owner;
  const { state, daysLeft } = listingState(listing);
  const inactive = state !== 'active';
  const where = place(listing);

  const showPhone = async () => {
    // համարը տեսնում են միայն մուտք գործածները
    if (!user) return navigate('/login');
    setPhoneBusy(true);
    setPhoneError('');
    try {
      setPhone((await api(`/listings/${id}/phone`)).phone);
    } catch (e) {
      setPhoneError(e.message);
    } finally {
      setPhoneBusy(false);
    }
  };

  const changeStatus = async (action) => {
    if (action === 'close' && !confirm(t('detail.confirmClose'))) return;
    try {
      setListing(await api(`/listings/${id}/status`, { method: 'PATCH', body: { action } }));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  };

  const remove = async () => {
    if (!confirm(t('detail.confirmDelete'))) return;
    try {
      await api(`/listings/${id}`, { method: 'DELETE' });
      navigate('/my', { replace: true }); // ջնջված էջին «Հետ»-ով չվերադառնալու համար
    } catch (e) {
      setError(e.message);
    }
  };

  const addComment = async (e) => {
    e.preventDefault();
    try {
      const c = await api(`/listings/${id}/comments`, { method: 'POST', body: { body: text } });
      setComments([...comments, c]);
      setText('');
    } catch (err) {
      setError(err.message);
    }
  };

  const deleteComment = async (cid) => {
    try {
      await api(`/comments/${cid}`, { method: 'DELETE' });
      setComments(comments.filter((c) => c._id !== cid));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <BackButton fallback="/" />

      <div className="detail">
        <div>
          <article className="panel detail-main">
            {inactive && (
              <div className={`state-banner state-${state}`} role="status">
                {state === 'hidden'
                  ? '🚫 ' + t('detail.hiddenBanner')
                  : state === 'closed'
                    ? '✅ ' + t('detail.closedBanner')
                    : '⏳ ' + t('detail.expiredBanner')}
                {isOwner && state !== 'hidden' && <span className="state-banner-sub">{t('detail.ownerHidden')}</span>}
              </div>
            )}
            <div className="card-top">
              <span className="cat">
                <span className="cat-icon">{CATEGORY_ICONS[listing.category]}</span>
                {t(`cat.${listing.category}`)}
              </span>
              <span className={`badge badge-${listing.type}`}>{t(`type.${listing.type}`)}</span>
            </div>
            <h1>{listing.title}</h1>
            {listing.description && <p className="pre detail-desc">{listing.description}</p>}
            <div className="meta-list">
              {where && <span className="meta">📍 {where}</span>}
              <span className="meta">🗓 {formatDate(listing.createdAt)}</span>
              <span className="meta">💬 {t('detail.commentsCount', { n: comments.length })}</span>
            </div>
          </article>

          {error && (
            <div className="alert" role="alert" style={{ marginTop: 16 }}>
              {error}
            </div>
          )}

          <section className="panel comments">
            <h3>
              {t('detail.comments')} <span className="count-pill">{comments.length}</span>
            </h3>
            {comments.length === 0 && <p className="no-comments">{t('detail.noComments')}</p>}
            {comments.map((c) => (
              <div key={c._id} className="comment">
                <span className="avatar">{initials(c.authorName)}</span>
                <div className="comment-body">
                  <div className="comment-head">
                    <strong>{c.authorName}</strong>
                    <span className="muted small">{formatDate(c.createdAt)}</span>
                    {/* ջնջել կարող են հեղինակը և հայտարարության տերը */}
                    {user && (user.id === c.author || isOwner) && (
                      <button className="link-btn small" onClick={() => deleteComment(c._id)}>
                        {t('detail.delete')}
                      </button>
                    )}
                  </div>
                  <p className="pre">{c.body}</p>
                </div>
              </div>
            ))}

            {inactive ? (
              <p className="muted">{t('detail.commentsClosed')}</p>
            ) : user ? (
              <form onSubmit={addComment} className="comment-form">
                <textarea
                  aria-label={t('detail.comment')}
                  rows={3}
                  required
                  maxLength={1000}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={t('detail.commentPlaceholder')}
                />
                <button className="btn btn-primary">{t('detail.send')}</button>
              </form>
            ) : (
              <p className="muted">
                <Link to="/login" style={{ color: 'var(--primary)', fontWeight: 600 }}>
                  {t('detail.loginToComment')}
                </Link>
                {t('detail.loginToCommentRest')}
              </p>
            )}
          </section>
        </div>

        <aside className="aside">
          <div className="panel">
            <div className="price-label">{t(listing.type === 'need' ? 'detail.budget' : 'detail.price')}</div>
            <div className="price">{formatPrice(listing)}</div>
            {(!inactive || isOwner) && !phone && (
              <>
                <button type="button" className="btn btn-call" onClick={showPhone} disabled={phoneBusy}>
                  📞 {phoneBusy ? '...' : t('detail.showPhone')}
                </button>
                {phoneError && (
                  <div className="alert" role="alert" style={{ marginTop: 10 }}>
                    {phoneError}
                  </div>
                )}
              </>
            )}
            {(!inactive || isOwner) && phone && (
              <>
                <a href={`tel:${phone.replace(/\s/g, '')}`} className="btn btn-call" aria-label={`${t('detail.call')} ${phone}`}>
                  📞 {t('detail.call')}
                </a>
                <p className="muted small" style={{ textAlign: 'center', margin: '10px 0 0' }}>
                  {phone}
                </p>
                {owner.contactMethods.length > 0 && (
                  <div className="msg-buttons">
                    {owner.contactMethods.map((m) => {
                      const href = contactLink(m, phone);
                      return href ? (
                        <a key={m} href={href} target="_blank" rel="noopener noreferrer" className={`btn btn-msg msg-${m}`}>
                          <span aria-hidden>{CONTACT_ICONS[m]}</span> {t(`contact.${m}`)}
                        </a>
                      ) : null;
                    })}
                  </div>
                )}
              </>
            )}

            <Link to={`/users/${listing.owner}`} className="owner owner-link">
              <Avatar name={listing.ownerName} src={owner.avatar} size="lg" />
              <div>
                <strong>{listing.ownerName}</strong>
                <span className="muted small">{t('detail.author')}</span>
              </div>
              <span className="owner-arrow" aria-hidden>
                ›
              </span>
            </Link>
          </div>

          {!isOwner && (
            <div className="report-row">
              <ReportButton targetType="listing" targetId={listing._id} />
            </div>
          )}

          {/* թաքցվածը տերը չի կարող նորից ակտիվացնել. միայն մոդերատորը */}
          {isOwner && state !== 'hidden' && (
            <div className="panel status-panel">
              <div className="status-row">
                <StatusBadge listing={listing} />
                {state === 'active' && <span className="muted small">{t('detail.expiresIn', { n: daysLeft })}</span>}
              </div>
              {state === 'active' ? (
                <>
                  <button className="btn btn-success" onClick={() => changeStatus('close')}>
                    {t('detail.markFound')}
                  </button>
                  {daysLeft <= 7 && (
                    <button className="btn" onClick={() => changeStatus('activate')}>
                      {t('detail.renew')}
                    </button>
                  )}
                </>
              ) : (
                <button className="btn btn-primary" onClick={() => changeStatus('activate')}>
                  {t('detail.activate')}
                </button>
              )}
            </div>
          )}

          {isOwner && (
            <div className="owner-actions">
              <Link to={`/listings/${id}/edit`} className="btn">
                ✏️ {t('detail.edit')}
              </Link>
              <button className="btn btn-danger" onClick={remove}>
                🗑 {t('detail.delete')}
              </button>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
