import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import AuthLayout from '../components/AuthLayout.jsx';
import RegionSelect from '../components/RegionSelect.jsx';
import PhoneInput from '../components/PhoneInput.jsx';
import { useI18n } from '../i18n.jsx';

export default function Register() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const { t } = useI18n();
  const [form, setForm] = useState({ name: '', email: '', phone: '', region: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirm) return setError(t('reset.mismatch'));
    setBusy(true);
    setError('');
    try {
      const { confirm, ...body } = form; // կրկնված գաղտնաբառը սերվեր չենք ուղարկում
      login(await api('/register', { method: 'POST', body }));
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title={t('register.sideTitle')} subtitle={t('register.sideSub')}>
      <form className="form" onSubmit={submit}>
        <div className="form-head">
          <div className="icon-badge">✨</div>
          <h2>{t('register.title')}</h2>
          <p>{t('register.sub')}</p>
        </div>
        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}
        <label>
          {t('register.name')}
          <input required maxLength={60} autoComplete="name" value={form.name} onChange={set('name')} />
        </label>
        <label>
          Email
          <input type="email" autoComplete="email" required value={form.email} onChange={set('email')} />
        </label>
        <div className="row">
          <label>
            {t('register.phone')}
            <PhoneInput required value={form.phone} onChange={set('phone')} />
          </label>
          <label>
            {t('region.label')}
            <RegionSelect required value={form.region} onChange={set('region')} />
          </label>
        </div>
        <label>
          {t('register.password')}
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            value={form.password}
            onChange={set('password')}
          />
        </label>
        <label>
          {t('reset.confirm')}
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            value={form.confirm}
            onChange={set('confirm')}
          />
        </label>
        <button className="btn btn-primary btn-block" disabled={busy}>
          {busy ? '...' : t('register.submit')}
        </button>
        <p className="muted small form-foot">
          {t('register.haveAccount')} <Link to="/login">{t('register.login')}</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
