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

// Նկարը կտրում ենք քառակուսի և փոքրացնում 256px, որ բազայում քիչ տեղ զբաղեցնի
function resizeImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.width, img.height);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = AVATAR_SIZE;
      canvas.getContext('2d').drawImage(
        img,
        (img.width - side) / 2, (img.height - side) / 2, side, side,
        0, 0, AVATAR_SIZE, AVATAR_SIZE
      );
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

  if (!form) return error ? <div className="alert" role="alert">{error}</div> : <p className="muted">{t('detail.loading')}</p>;

  const update = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    setSaved(false);
  };
  const set = (key) => (e) => update({ [key]: e.target.value });

  const pickPhoto = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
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
    <form className="form" onSubmit={submit}>
      <BackButton fallback="/" />
      <div className="form-head">
        <div className="icon-badge">👤</div>
        <h2>{t('profile.title')}</h2>
        <p>{t('profile.sub')}</p>
        <p className="small"><Link to={`/users/${user.id}`} className="text-link">{t('profile.viewPublic')} →</Link></p>
      </div>
      {error && <div className="alert" role="alert">{error}</div>}

      <div className="form-section">
        <p className="form-section-title"><span className="step">1</span> {t('profile.basic')}</p>
        <div className="avatar-edit">
          <Avatar name={form.name} src={form.avatar} size="xl" />
          <div className="avatar-edit-actions">
            <span className="field-label">{t('profile.photo')}</span>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn" onClick={() => fileRef.current.click()}>📷 {t('profile.uploadPhoto')}</button>
              {form.avatar && (
                <button type="button" className="btn btn-danger" onClick={() => update({ avatar: '' })}>{t('profile.removePhoto')}</button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickPhoto} />
          </div>
        </div>
        <div className="row">
          <label>
            {t('profile.name')}
            <input required autoComplete="name" value={form.name} onChange={set('name')} />
          </label>
          <label>
            {t('profile.email')}
            <input type="email" value={form.email} disabled />
          </label>
        </div>
        <div className="row three">
          <label>
            {t('register.phone')}
            <PhoneInput required value={form.phone} onChange={set('phone')} />
          </label>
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

      <div className="form-section">
        <p className="form-section-title"><span className="step">2</span> {t('profile.about')}</p>
        <label>
          {t('profile.bio')}
          <textarea rows={4} maxLength={500} value={form.bio} onChange={set('bio')} placeholder={t('profile.bioPh')} />
        </label>
        <fieldset className="plain-fieldset">
          <legend className="field-label">{t('profile.skills')}</legend>
          <div className="cat-picker">
            {CATEGORY_KEYS.map((k) => (
              <label key={k} className={form.skills.includes(k) ? 'cat-option active' : 'cat-option'}>
                <input type="checkbox" checked={form.skills.includes(k)} onChange={() => update({ skills: toggle(form.skills, k) })} />
                <span className="emoji">{CATEGORY_ICONS[k]}</span>
                {t(`cat.${k}`)}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="form-section">
        <p className="form-section-title"><span className="step">3</span> {t('profile.contact')}</p>
        <p className="hint" style={{ margin: '-8px 0 0' }}>{t('profile.contactHint')}</p>
        <div className="toggle-chips">
          {CONTACT_METHODS.map((m) => (
            <label key={m} className={form.contactMethods.includes(m) ? 'toggle-chip active' : 'toggle-chip'}>
              <input type="checkbox" checked={form.contactMethods.includes(m)} onChange={() => update({ contactMethods: toggle(form.contactMethods, m) })} />
              <span aria-hidden>{CONTACT_ICONS[m]}</span> {t(`contact.${m}`)}
            </label>
          ))}
        </div>
      </div>

      <button className="btn btn-primary btn-block" disabled={busy}>
        {busy ? '...' : saved ? t('profile.saved') : t('profile.save')}
      </button>
    </form>
  );
}
