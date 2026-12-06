import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import AuthLayout from '../components/AuthLayout.jsx';
import { useI18n } from '../i18n.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const { t } = useI18n();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const doLogin = async (body) => {
    setBusy(true);
    setError('');
    try {
      login(await api('/login', { method: 'POST', body }));
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    doLogin(form);
  };

  // demo հաշվով մուտք մեկ սեղմումով (տվյալները նույնն են, ինչ seed.js-ում)։
  // Միայն dev ռեժիմում. production build-ում import.meta.env.DEV-ը false է,
  // և այս ճյուղը (տվյալների հետ միասին) ամբողջությամբ դուրս է մնում bundle-ից
  const demoLogin = import.meta.env.DEV
    ? () => {
        const demo = { email: 'demo@kargo.am', password: 'demo123' };
        setForm(demo);
        doLogin(demo);
      }
    : null;

  return (
    <AuthLayout title={t('login.sideTitle')} subtitle={t('login.sideSub')}>
    <form className="form" onSubmit={submit}>
      <div className="form-head">
        <div className="icon-badge">👋</div>
        <h2>{t('login.title')}</h2>
        <p>{t('login.sub')}</p>
      </div>
      {error && <div className="alert" role="alert">{error}</div>}
      <label>
        Email
        <input type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      </label>
      <label>
        {t('login.password')}
        <input type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
      </label>
      <Link to="/forgot-password" className="forgot-link">{t('login.forgot')}</Link>
      <button className="btn btn-primary btn-block" disabled={busy}>{busy ? '...' : t('login.submit')}</button>
      {import.meta.env.DEV && (
        <>
          <div className="or-sep"><span>{t('login.or')}</span></div>
          <button type="button" className="btn btn-block" onClick={demoLogin} disabled={busy}>{t('login.demo')}</button>
        </>
      )}
      <p className="muted small form-foot">
        {t('login.noAccount')} <Link to="/register">{t('login.register')}</Link>
      </p>
    </form>
    </AuthLayout>
  );
}
