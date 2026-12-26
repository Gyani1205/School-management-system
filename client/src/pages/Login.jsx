import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { errorMessage } from '../api/client.js';
import { Field } from '../components/ui.jsx';

export default function Login() {
  const { user, login } = useAuth();
  const { state } = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={state?.from || '/'} replace />;

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(form);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };
  const bind = (name) => ({ value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }), required: true, className: 'input' });

  return (
    <main className="grid min-h-screen place-items-center bg-navy p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-lg bg-white p-8">
        <div>
          <h1 className="text-2xl font-bold text-navy">School Register</h1>
          <p className="text-sm text-slate-600">Attendance and fees. Sign in to continue.</p>
        </div>
        <Field label="Email"><input type="email" autoComplete="username" {...bind('email')} /></Field>
        <Field label="Password"><input type="password" autoComplete="current-password" {...bind('password')} /></Field>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <button className="btn w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  );
}
