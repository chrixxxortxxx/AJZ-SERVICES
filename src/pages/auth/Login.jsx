import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import AuthShell from './AuthShell';
import { FormError } from '../../components/common/States';
import { useAuth } from '../../contexts/AuthContext';
import { isEmail } from '../../lib/format';

export default function Login() {
  const { signIn, user, profile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user && profile) {
      const from = location.state?.from;
      navigate(from || (['admin', 'staff', 'installer'].includes(profile.role) ? '/admin' : '/account'), { replace: true });
    }
  }, [user, profile, navigate, location.state]);

  const submit = async (e) => {
    e.preventDefault();
    if (!isEmail(email) || !password) return setError('Enter your email and password.');
    setBusy(true);
    setError('');
    try {
      await signIn(email, password);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Log in">
      <h1 style={{ fontSize: 32 }}>Welcome back</h1>
      {params.get('verified') && <div className="alert alert-success">Your email is verified. You can log in now.</div>}
      <form className="stack" onSubmit={submit} noValidate>
        <label className="field">Email<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label className="field">Password<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        <Link to="/forgot-password" className="muted small" style={{ alignSelf: 'flex-end' }}>Forgot password?</Link>
        <FormError>{error}</FormError>
        <button className="btn btn-block" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      </form>
      <p className="muted small">New here? <Link to="/register" state={location.state}>Create an account</Link></p>
    </AuthShell>
  );
}
