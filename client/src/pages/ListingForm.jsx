import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, CATEGORY_ICONS, CATEGORY_KEYS, TYPE_KEYS } from '../api.js';
import { useI18n } from '../i18n.jsx';
import BackButton from '../components/BackButton.jsx';
import { useAuth } from '../auth.jsx';
import RegionSelect from '../components/RegionSelect.jsx';
import PhoneInput from '../components/PhoneInput.jsx';

const EMPTY = {
  type: 'need',
  category: 'labor',
  title: '',
  description: '',
  priceType: 'negotiable',
  price: '',
  priceUnit: '',
  region: '',
  city: '',
  phone: '',
};
// նույնն են, ինչ server/models.js-ի PRICE_TYPES / PRICE_UNITS-ում
const PRICE_TYPES = ['fixed', 'from', 'negotiable', 'free'];
const PRICE_UNITS = ['job', 'hour', 'day', 'month'];
// գինը և միավորը պետք են միայն այս տեսակների համար
const hasPrice = (priceType) => priceType === 'fixed' || priceType === 'from';
const PRICE_TYPE_LABELS = {
  fixed: 'form.priceType.fixed',
  from: 'form.priceType.from',
  negotiable: 'price.negotiable',
  free: 'price.free',
};

// սահմանները նույնն են, ինչ server/models.js-ի LIMITS-ում
const MAX_PRICE = 10000000;
const MAX_DESCRIPTION = 2000;
// գնի դաշտում չթողնել գրել e/E (1e400), +/- և տասնորդական կետ
const blockPriceKeys = (e) => {
  if (['e', 'E', '+', '-', '.', ','].includes(e.key)) e.preventDefault();
};

const TYPE_INFO = {
  need: { emoji: '🙋', sub: 'form.needSub' },
  offer: { emoji: '💪', sub: 'form.offerSub' },
};

export default function ListingForm() {
  const { id } = useParams(); // եթե կա id՝ խմբագրում ենք, եթե ոչ՝ նորն ենք ստեղծում
  const navigate = useNavigate();
  const { t } = useI18n();
  const { user } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // նոր հայտարարության մեջ հեռախոսն ու քաղաքը վերցնում ենք պրոֆիլից
  useEffect(() => {
    if (id || !user) return;
    setForm((f) => ({
      ...f,
      phone: f.phone || user.phone || '',
      region: f.region || user.region || '',
      city: f.city || user.city || '',
    }));
  }, [id, user?.phone, user?.region, user?.city]);

  useEffect(() => {
    if (!id) return;
    // հեռախոսը մանրամասն պատասխանում չկա, ուստի տերը այն վերցնում է առանձին
    const phoneReq = api(`/listings/${id}/phone`).catch((e) => {
      setError(e.message); // օր.՝ սահմանաչափ. ձևը բացվում է, համարը կարելի է նորից գրել
      return { phone: '' };
    });
    Promise.all([api(`/listings/${id}`), phoneReq])
      .then(([{ listing }, { phone }]) => {
        // ուրիշի հայտարարությունը խմբագրել չի կարելի՝ տանում ենք դիտման էջ
        if (listing.owner !== user?.id) {
          navigate(`/listings/${id}`, { replace: true });
          return;
        }
        setForm({
          type: listing.type,
          category: listing.category,
          title: listing.title,
          description: listing.description || '',
          // հին հայտարարություններ (առանց priceType)՝ նույն կանոնով, ինչ formatPrice-ում
          priceType: listing.priceType || (listing.price == null ? 'negotiable' : listing.price === 0 ? 'free' : 'fixed'),
          price: listing.price || '',
          priceUnit: listing.priceUnit || (listing.price ? 'job' : ''),
          region: listing.region || '',
          city: listing.city || '',
          phone: phone || '',
        });
      })
      .catch((e) => setError(e.message));
  }, [id, user?.id]);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  // պայմանագրային/անվճար՝ մաքրում ենք գինը և միավորը, որ հին արժեքը չուղարկվի
  const setPriceType = (e) => {
    const priceType = e.target.value;
    setForm((f) =>
      hasPrice(priceType) ? { ...f, priceType, priceUnit: f.priceUnit || 'job' } : { ...f, priceType, price: '', priceUnit: '' }
    );
  };
  const showPrice = hasPrice(form.priceType);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const saved = id
        ? await api(`/listings/${id}`, { method: 'PUT', body: form })
        : await api('/listings', { method: 'POST', body: form });
      // replace՝ որ «Հետ»-ը նորից ձևը չբացի
      navigate(`/listings/${saved._id}`, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="form" onSubmit={submit}>
      {id ? <BackButton fallback={`/listings/${id}`} label={t('form.cancel')} /> : <BackButton fallback="/" />}
      <div className="form-head">
        <div className="icon-badge">{id ? '✏️' : '📝'}</div>
        <h2>{id ? t('form.editTitle') : t('form.newTitle')}</h2>
        <p>{t('form.sub')}</p>
      </div>
      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}

      <fieldset className="form-section" style={{ border: 0, margin: 0, padding: 0 }}>
        <legend className="form-section-title" style={{ marginBottom: 14 }}>
          <span className="step">1</span> {t('form.step1')}
        </legend>
        <div className="radio-group">
          {TYPE_KEYS.map((k) => (
            <label key={k} className={form.type === k ? 'radio active' : 'radio'}>
              <input type="radio" name="type" value={k} checked={form.type === k} onChange={set('type')} />
              <span className="r-emoji">{TYPE_INFO[k].emoji}</span>
              <span>
                <span className="r-title">{t(`type.${k}`)}</span>
                <span className="r-sub">{t(TYPE_INFO[k].sub)}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset
        className="form-section"
        style={{ border: 0, margin: 0, padding: '22px 0 0', borderTop: '1px solid var(--border)' }}
      >
        <legend className="sr-only">{t('form.step2')}</legend>
        <p className="form-section-title">
          <span className="step">2</span> {t('form.step2')}
        </p>
        <div className="cat-picker">
          {CATEGORY_KEYS.map((k) => (
            <label key={k} className={form.category === k ? 'cat-option active' : 'cat-option'}>
              <input type="radio" name="category" value={k} checked={form.category === k} onChange={set('category')} />
              <span className="emoji">{CATEGORY_ICONS[k]}</span>
              {t(`cat.${k}`)}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="form-section">
        <p className="form-section-title">
          <span className="step">3</span> {t('form.step3')}
        </p>
        <label>
          {t('form.title')}
          <input
            required
            minLength={3}
            maxLength={120}
            value={form.title}
            onChange={set('title')}
            placeholder={form.type === 'need' ? t('form.titleNeedPh') : t('form.titleOfferPh')}
          />
        </label>
        <label>
          {t('form.description')}
          <textarea
            rows={5}
            maxLength={MAX_DESCRIPTION}
            value={form.description}
            onChange={set('description')}
            placeholder={t('form.descriptionPh')}
          />
          <span className="hint char-count" aria-live="polite">
            {form.description.length} / {MAX_DESCRIPTION}
          </span>
        </label>
      </div>

      <div className="form-section">
        <p className="form-section-title">
          <span className="step">4</span> {t('form.step4')}
        </p>
        <fieldset className="price-type-field">
          <legend>{t('form.priceType')}</legend>
          <div className="segmented price-types">
            {PRICE_TYPES.map((k) => (
              <label key={k} className={form.priceType === k ? 'active' : undefined}>
                <input type="radio" name="priceType" value={k} checked={form.priceType === k} onChange={setPriceType} />
                {t(PRICE_TYPE_LABELS[k])}
              </label>
            ))}
          </div>
        </fieldset>
        {showPrice && (
          <div className="row">
            <label>
              {/* «պետք է»՝ բյուջե, «առաջարկում եմ»՝ գին */}
              {t(form.type === 'need' ? 'form.budget' : 'form.price')}
              <input
                type="number"
                inputMode="numeric"
                required
                min={1}
                max={MAX_PRICE}
                step={1}
                value={form.price}
                onChange={set('price')}
                onKeyDown={blockPriceKeys}
              />
            </label>
            <label>
              {t('form.priceUnit')}
              <select value={form.priceUnit || 'job'} onChange={set('priceUnit')}>
                {PRICE_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {t(`form.unit.${u}`)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
        <label>
          {t('form.phone')}
          <PhoneInput required value={form.phone} onChange={set('phone')} />
        </label>
        <div className="row">
          <label>
            {t('region.label')}
            <RegionSelect required value={form.region} onChange={set('region')} />
          </label>
          <label>
            {t('form.city')} <span className="hint">{t('form.optional')}</span>
            <input maxLength={80} value={form.city} onChange={set('city')} placeholder={t('form.cityPh')} />
          </label>
        </div>
      </div>

      <button className="btn btn-primary btn-block" disabled={busy}>
        {busy ? '...' : id ? t('form.save') : t('form.publish')}
      </button>
    </form>
  );
}
