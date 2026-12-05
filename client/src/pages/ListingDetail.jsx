import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, CATEGORIES, CATEGORY_ICONS, TYPES, formatDate, formatPrice, initials } from '../api.js';
import { useAuth } from '../auth.jsx';

export default function ListingDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [listing, setListing] = useState(null);
  const [comments, setComments] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/listings/${id}`)
      .then((d) => {
        setListing(d.listing);
        setComments(d.comments);
      })
      .catch((e) => setError(e.message));
  }, [id]);

  if (error && !listing) return <div className="alert" role="alert">{error}</div>;
  if (!listing) return <p className="muted">Բեռնվում է...</p>;

  const isOwner = user && user.id === listing.owner;

  const remove = async () => {
    if (!confirm('Ջնջե՞լ հայտարարությունը')) return;
    try {
      await api(`/listings/${id}`, { method: 'DELETE' });
      navigate('/my');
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
      <Link to="/" className="back">← Բոլոր հայտարարությունները</Link>

      <div className="detail">
        <div>
          <article className="panel detail-main">
            <div className="card-top">
              <span className="cat">
                <span className="cat-icon">{CATEGORY_ICONS[listing.category]}</span>
                {CATEGORIES[listing.category]}
              </span>
              <span className={`badge badge-${listing.type}`}>{TYPES[listing.type]}</span>
            </div>
            <h1>{listing.title}</h1>
            {listing.description && <p className="pre detail-desc">{listing.description}</p>}
            <div className="meta-list">
              {listing.city && <span className="meta">📍 {listing.city}</span>}
              <span className="meta">🗓 {formatDate(listing.createdAt)}</span>
              <span className="meta">💬 {comments.length} մեկնաբանություն</span>
            </div>
          </article>

          {error && <div className="alert" role="alert" style={{ marginTop: 16 }}>{error}</div>}

          <section className="panel comments">
            <h3>
              Մեկնաբանություններ <span className="count-pill">{comments.length}</span>
            </h3>
            {comments.length === 0 && <p className="no-comments">Դեռ մեկնաբանություններ չկան։ Եղեք առաջինը։</p>}
            {comments.map((c) => (
              <div key={c._id} className="comment">
                <span className="avatar">{initials(c.authorName)}</span>
                <div className="comment-body">
                  <div className="comment-head">
                    <strong>{c.authorName}</strong>
                    <span className="muted small">{formatDate(c.createdAt)}</span>
                    {user && user.id === c.author && (
                      <button className="link-btn small" onClick={() => deleteComment(c._id)}>Ջնջել</button>
                    )}
                  </div>
                  <p className="pre">{c.body}</p>
                </div>
              </div>
            ))}

            {user ? (
              <form onSubmit={addComment} className="comment-form">
                <textarea aria-label="Մեկնաբանություն" rows={3} required value={text} onChange={(e) => setText(e.target.value)} placeholder="Գրեք մեկնաբանություն կամ հարց..." />
                <button className="btn btn-primary">Ուղարկել ➤</button>
              </form>
            ) : (
              <p className="muted"><Link to="/login" style={{ color: 'var(--primary)', fontWeight: 600 }}>Մուտք գործեք</Link>, որ մեկնաբանեք։</p>
            )}
          </section>
        </div>

        <aside className="aside">
          <div className="panel">
            <div className="price-label">Գին</div>
            <div className="price">{formatPrice(listing.price)}</div>
            <a href={`tel:${listing.phone.replace(/\s/g, '')}`} className="btn btn-call" aria-label={`Զանգել ${listing.phone}`}>
              📞 Զանգել
            </a>
            <p className="muted small" style={{ textAlign: 'center', margin: '10px 0 0' }}>{listing.phone}</p>

            <div className="owner">
              <span className="avatar lg">{initials(listing.ownerName)}</span>
              <div>
                <strong>{listing.ownerName}</strong>
                <span className="muted small">Հայտարարության հեղինակ</span>
              </div>
            </div>
          </div>

          {isOwner && (
            <div className="owner-actions">
              <Link to={`/listings/${id}/edit`} className="btn">✏️ Խմբագրել</Link>
              <button className="btn btn-danger" onClick={remove}>🗑 Ջնջել</button>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
