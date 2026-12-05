import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import AuthLayout from '../components/AuthLayout.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      login(await api('/login', { method: 'POST', body: form }));
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Գտիր աշխատանք կամ օգնական" subtitle="Հազարավոր մարդիկ արդեն գտնում են իրար «Գործ կա»-ում։">
    <form className="form" onSubmit={submit}>
      <div className="form-head">
        <div className="icon-badge">👋</div>
        <h2>Բարի վերադարձ</h2>
        <p>Մուտք գործեք ձեր հաշիվ</p>
      </div>
      {error && <div className="alert" role="alert">{error}</div>}
      <label>
        Email
        <input type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      </label>
      <label>
        Գաղտնաբառ
        <input type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
      </label>
      <button className="btn btn-primary btn-block" disabled={busy}>{busy ? '...' : 'Մուտք գործել'}</button>
      <div className="demo-hint">Demo՝ <code>demo@gortska.am</code> / <code>demo123</code></div>
      <p className="muted small form-foot">
        Հաշիվ չունե՞ք։ <Link to="/register">Գրանցվել</Link>
      </p>
    </form>
    </AuthLayout>
  );
}
