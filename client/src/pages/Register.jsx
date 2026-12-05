import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import AuthLayout from '../components/AuthLayout.jsx';

export default function Register() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      login(await api('/register', { method: 'POST', body: form }));
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Միացեք «Գործ կա»-ին" subtitle="Գրանցվեք և սկսեք գտնել աշխատանք կամ օգնականներ ձեր քաղաքում։">
    <form className="form" onSubmit={submit}>
      <div className="form-head">
        <div className="icon-badge">✨</div>
        <h2>Ստեղծել հաշիվ</h2>
        <p>Գրանցվեք և տեղադրեք ձեր առաջին հայտարարությունը</p>
      </div>
      {error && <div className="alert" role="alert">{error}</div>}
      <label>
        Անուն
        <input required autoComplete="name" value={form.name} onChange={set('name')} />
      </label>
      <label>
        Email
        <input type="email" autoComplete="email" required value={form.email} onChange={set('email')} />
      </label>
      <label>
        Գաղտնաբառ (առնվազն 6 նիշ)
        <input type="password" autoComplete="new-password" required minLength={6} value={form.password} onChange={set('password')} />
      </label>
      <button className="btn btn-primary btn-block" disabled={busy}>{busy ? '...' : 'Գրանցվել'}</button>
      <p className="muted small form-foot">
        Արդեն ունե՞ք հաշիվ։ <Link to="/login">Մուտք</Link>
      </p>
    </form>
    </AuthLayout>
  );
}
