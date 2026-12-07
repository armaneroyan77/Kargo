import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useI18n } from '../i18n.jsx';
import AuthLayout from '../components/AuthLayout.jsx';

export default function ForgotPassword() {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/forgot-password', { method: 'POST', body: { email } });
      setSent(true);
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
          <div className="icon-badge">🔑</div>
          <h2>{t('forgot.title')}</h2>
          <p>{t('forgot.sub')}</p>
        </div>
        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}
        {sent ? (
          <div className="notice" role="status">
            {t('forgot.sent')}
          </div>
        ) : (
          <>
            <label>
              Email
              <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <button className="btn btn-primary btn-block" disabled={busy}>
              {busy ? '...' : t('forgot.submit')}
            </button>
          </>
        )}
        <p className="muted small form-foot">
          <Link to="/login">← {t('forgot.back')}</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
