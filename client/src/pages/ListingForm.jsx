import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, CATEGORIES, CATEGORY_ICONS, TYPES } from '../api.js';

const EMPTY = { type: 'need', category: 'labor', title: '', description: '', price: '', city: '', phone: '' };

const TYPE_INFO = {
  need: { emoji: '🙋', sub: 'Ինձ օգնություն է պետք' },
  offer: { emoji: '💪', sub: 'Առաջարկում եմ ծառայություն' },
};

export default function ListingForm() {
  const { id } = useParams(); // եթե կա id՝ խմբագրում ենք, եթե ոչ՝ նորն ենք ստեղծում
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    api(`/listings/${id}`)
      .then(({ listing }) =>
        setForm({
          type: listing.type,
          category: listing.category,
          title: listing.title,
          description: listing.description || '',
          price: listing.price ?? '',
          city: listing.city || '',
          phone: listing.phone,
        })
      )
      .catch((e) => setError(e.message));
  }, [id]);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const saved = id
        ? await api(`/listings/${id}`, { method: 'PUT', body: form })
        : await api('/listings', { method: 'POST', body: form });
      navigate(`/listings/${saved._id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="form" onSubmit={submit}>
      <div className="form-head">
        <div className="icon-badge">{id ? '✏️' : '📝'}</div>
        <h2>{id ? 'Խմբագրել հայտարարությունը' : 'Նոր հայտարարություն'}</h2>
        <p>Լրացրեք դաշտերը, և մարդիկ կկապվեն ձեզ հետ</p>
      </div>
      {error && <div className="alert" role="alert">{error}</div>}

      <fieldset className="form-section" style={{ border: 0, margin: 0, padding: 0 }}>
      <legend className="form-section-title" style={{ marginBottom: 14 }}><span className="step">1</span> Ի՞նչ եք ուզում</legend>
      <div className="radio-group">
        {Object.entries(TYPES).map(([k, v]) => (
          <label key={k} className={form.type === k ? 'radio active' : 'radio'}>
            <input type="radio" name="type" value={k} checked={form.type === k} onChange={set('type')} />
            <span className="r-emoji">{TYPE_INFO[k].emoji}</span>
            <span>
              <span className="r-title">{v}</span>
              <span className="r-sub">{TYPE_INFO[k].sub}</span>
            </span>
          </label>
        ))}
      </div>

      </fieldset>

      <fieldset className="form-section" style={{ border: 0, margin: 0, padding: '22px 0 0', borderTop: '1px solid var(--border)' }}>
      <legend className="sr-only">Կատեգորիա</legend>
      <p className="form-section-title"><span className="step">2</span> Կատեգորիա</p>
      <div className="cat-picker">
        {Object.entries(CATEGORIES).map(([k, v]) => (
          <label key={k} className={form.category === k ? 'cat-option active' : 'cat-option'}>
            <input type="radio" name="category" value={k} checked={form.category === k} onChange={set('category')} />
            <span className="emoji">{CATEGORY_ICONS[k]}</span>
            {v}
          </label>
        ))}
      </div>

      </fieldset>

      <div className="form-section">
      <p className="form-section-title"><span className="step">3</span> Մանրամասներ</p>
      <label>
        Վերնագիր
        <input required minLength={3} maxLength={120} value={form.title} onChange={set('title')}
          placeholder={form.type === 'need' ? 'Օր.՝ Պետք է 2 բեռնակիր' : 'Օր.՝ Սթափ վարորդ գիշերային ժամերին'} />
      </label>
      <label>
        Նկարագրություն
        <textarea rows={5} maxLength={2000} value={form.description} onChange={set('description')}
          placeholder="Մանրամասներ՝ երբ, որտեղ, ինչ պայմաններով..." />
      </label>
      </div>

      <div className="form-section">
      <p className="form-section-title"><span className="step">4</span> Գին և կոնտակտ</p>
      <div className="row three">
        <label>
          Գին (֏) <span className="hint">դատարկ՝ պայմանագրային</span>
          <input type="number" min={0} value={form.price} onChange={set('price')} placeholder="Պայմանագրային" />
        </label>
        <label>
          Քաղաք / թաղամաս
          <input value={form.city} onChange={set('city')} placeholder="Երևան" />
        </label>
        <label>
          Հեռախոս
          <input required type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} placeholder="+374 XX XXXXXX" />
        </label>
      </div>
      </div>

      <button className="btn btn-primary btn-block" disabled={busy}>{busy ? '...' : id ? 'Պահպանել' : 'Հրապարակել 🚀'}</button>
    </form>
  );
}
