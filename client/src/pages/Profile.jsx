import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, CATEGORY_ICONS, CATEGORY_KEYS } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useI18n } from '../i18n.jsx';
import BackButton from '../components/BackButton.jsx';
import Avatar from '../components/Avatar.jsx';
import RegionSelect from '../components/RegionSelect.jsx';
import PhoneInput from '../components/PhoneInput.jsx';
import { CONTACT_ICONS, CONTACT_METHODS } from '../contact.js';

const AVATAR_SIZE = 256;
// նկարը մինչև 5 ՄԲ (հետո այն միևնույն է փոքրացվում է 256px-ի)
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const BIO_MAX = 500; // նույնը, ինչ server/models.js-ի LIMITS.bio-ն

// Նկարը կտրում ենք քառակուսի և փոքրացնում 256px, որ բազայում քիչ տեղ զբաղեցնի
function resizeImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.width, img.height);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = AVATAR_SIZE;
      canvas
        .getContext('2d')
        .drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('bad image'));
    };
    img.src = url;
  });
}

const toggle = (list, value) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

export default function Profile() {
  const { t } = useI18n();
  const { user, login } = useAuth();
  const fileRef = useRef(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api('/me')
      .then((u) =>
        setForm({
          name: u.name,
          email: u.email,
          phone: u.phone,
          region: u.region,
          city: u.city,
          bio: u.bio,
          avatar: u.avatar,
          skills: u.skills,
          contactMethods: u.contactMethods,
        })
      )
      .catch((e) => setError(e.message));
  }, []);

  if (!form)
    return error ? (
      <div className="alert" role="alert">
        {error}
      </div>
    ) : (
      <p className="muted">{t('detail.loading')}</p>
    );

  const update = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    setSaved(false);
  };
  const set = (key) => (e) => update({ [key]: e.target.value });

  const pickPhoto = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type) || file.size > MAX_PHOTO_BYTES) {
      setError(t('profile.photoInvalid'));
      return;
    }
    try {
      update({ avatar: await resizeImage(file) });
      setError('');
    } catch {
      setError(t('profile.photoError'));
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { email, ...body } = form;
      login(await api('/me', { method: 'PUT', body }));
      setSaved(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="form profile-form" onSubmit={submit} aria-busy={busy}>
      <BackButton fallback="/" />
      <div className="form-head">
        <div className="icon-badge">👤</div>
        <h2>{t('profile.title')}</h2>
        <p>{t('profile.sub')}</p>
        <p className="small">
          <Link to={`/users/${user.id}`} className="text-link">
            {t('profile.viewPublic')} →
          </Link>
        </p>
      </div>
      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}

      {/* ───── 1. Հիմնական տվյալներ ───── */}
      <section className="profile-section" aria-labelledby="profile-basic">
        <div className="profile-section-head">
          <h3 id="profile-basic" className="form-section-title">
            <span className="step">1</span> {t('profile.basic')}
          </h3>
        </div>

        <div className="avatar-edit">
          <Avatar name={form.name} src={form.avatar} size="xl" />
          <div className="avatar-edit-actions">
            <div className="avatar-edit-buttons">
              <button type="button" className="btn" onClick={() => fileRef.current.click()}>
                📷 {t('profile.uploadPhoto')}
              </button>
              {form.avatar && (
                <button type="button" className="btn btn-danger" onClick={() => update({ avatar: '' })}>
                  {t('profile.removePhoto')}
                </button>
              )}
            </div>
            <span className="field-hint">{t('profile.photoHint')}</span>
            <input ref={fileRef} type="file" accept={PHOTO_TYPES.join(',')} hidden onChange={pickPhoto} />
          </div>
        </div>

        <div className="profile-row cols-2">
          <label className="field">
            <span className="field-label-text">{t('profile.name')}</span>
            <input required maxLength={60} autoComplete="name" value={form.name} onChange={set('name')} />
          </label>
          <label className="field">
            <span className="field-label-text">{t('profile.email')}</span>
            <input type="email" value={form.email} disabled />
          </label>
        </div>

        <div className="profile-row cols-3">
          <label className="field">
            <span className="field-label-text">{t('register.phone')}</span>
            <PhoneInput required value={form.phone} onChange={set('phone')} />
          </label>
          <label className="field">
            <span className="field-label-text">{t('region.label')}</span>
            <RegionSelect required value={form.region} onChange={set('region')} />
          </label>
          <label className="field">
            {/* «կամընտիր»-ը նույն տողում է, որ դաշտը հավասարվի հարևաններին */}
            <span className="field-label-text">
              {t('form.city')} <span className="field-optional">({t('form.optional')})</span>
            </span>
            <input maxLength={80} value={form.city} onChange={set('city')} placeholder={t('form.cityPh')} />
          </label>
        </div>
      </section>

      {/* ───── 2. Իմ մասին ───── */}
      <section className="profile-section" aria-labelledby="profile-about">
        <div className="profile-section-head">
          <h3 id="profile-about" className="form-section-title">
            <span className="step">2</span> {t('profile.about')}
          </h3>
        </div>

        <label className="field">
          <span className="field-label-text">{t('profile.bio')}</span>
          <textarea
            maxLength={BIO_MAX}
            value={form.bio}
            onChange={set('bio')}
            placeholder={t('profile.bioPh')}
            aria-describedby="bio-count"
          />
          <span id="bio-count" className="field-count" aria-live="polite">
            {(form.bio || '').length}/{BIO_MAX}
          </span>
        </label>

        <fieldset className="field plain-fieldset">
          <legend className="field-label-text">{t('profile.skills')}</legend>
          <div className="choice-grid">
            {CATEGORY_KEYS.map((k) => (
              <label key={k} className={form.skills.includes(k) ? 'choice active' : 'choice'}>
                <input
                  type="checkbox"
                  checked={form.skills.includes(k)}
                  onChange={() => update({ skills: toggle(form.skills, k) })}
                />
                <span className="choice-icon" aria-hidden>
                  {CATEGORY_ICONS[k]}
                </span>
                <span className="choice-label">{t(`cat.${k}`)}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      {/* ───── 3. Կապի եղանակներ ───── */}
      <section className="profile-section" aria-labelledby="profile-contact">
        <div className="profile-section-head">
          <h3 id="profile-contact" className="form-section-title">
            <span className="step">3</span> {t('profile.contact')}
          </h3>
          <p className="section-hint">{t('profile.contactHint')}</p>
        </div>

        <fieldset className="plain-fieldset">
          <legend className="sr-only">{t('profile.contact')}</legend>
          <div className="choice-chips">
            {CONTACT_METHODS.map((m) => (
              <label key={m} className={form.contactMethods.includes(m) ? 'choice choice-chip active' : 'choice choice-chip'}>
                <input
                  type="checkbox"
                  checked={form.contactMethods.includes(m)}
                  onChange={() => update({ contactMethods: toggle(form.contactMethods, m) })}
                />
                <span className="choice-icon" aria-hidden>
                  {CONTACT_ICONS[m]}
                </span>
                <span className="choice-label">{t(`contact.${m}`)}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      {/* բջջայինում՝ էկրանի ներքևում կպչող վահանակ */}
      <div className="profile-save-bar">
        <button className="btn btn-primary btn-block profile-save" disabled={busy}>
          {busy ? (
            <>
              <span className="spinner" aria-hidden /> {t('profile.saving')}
            </>
          ) : saved ? (
            t('profile.saved')
          ) : (
            t('profile.save')
          )}
        </button>
      </div>
    </form>
  );
}
