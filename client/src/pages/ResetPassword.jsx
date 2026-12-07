import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useI18n } from '../i18n.jsx';
import AuthLayout from '../components/AuthLayout.jsx';

export default function ResetPassword() {
  const { t } = useI18n();
  const { login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirm) return setError(t('reset.mismatch'));
    setBusy(true);
    setError('');
    try {
      login(await api('/reset-password', { method: 'POST', body: { token, password: form.password } }));
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title={t('login.sideTitle')} subtitle={t('login.sideSub')}>
      <form className="form" onSubmit={submit}>
        <div className="form-head">
          <div className="icon-badge">🔒</div>
          <h2>{t('reset.title')}</h2>
          <p>{t('reset.sub')}</p>
        </div>
        {!token ? (
          <div className="alert" role="alert">
            {t('reset.noToken')}
          </div>
        ) : (
          <>
            {error && (
              <div className="alert" role="alert">
                {error}
              </div>
            )}
            <label>
              {t('reset.password')}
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
              {busy ? '...' : t('reset.submit')}
            </button>
          </>
        )}
        <p className="muted small form-foot">
          <Link to="/forgot-password">{t('reset.requestNew')}</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
