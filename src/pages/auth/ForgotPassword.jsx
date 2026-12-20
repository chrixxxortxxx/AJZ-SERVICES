import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthShell from './AuthShell';
import { FormError } from '../../components/common/States';
import { useAuth } from '../../contexts/AuthContext';
import { isEmail } from '../../lib/format';

export default function ForgotPassword() {
  const { sendReset } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!isEmail(email)) return setError('Enter a valid email address.');
    setBusy(true);
    setError('');
    try {
      await sendReset(email);
      setSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Reset password">
      <h1 style={{ fontSize: 32 }}>Reset your password</h1>
      {sent ? (
        <div className="alert alert-success" role="status">If an account exists for {email}, a reset link is on its way. Check your inbox and spam folder.</div>
      ) : (
        <form className="stack" onSubmit={submit} noValidate>
          <p className="muted">Enter your email and we'll send you a link to set a new password.</p>
          <label className="field">Email<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <FormError>{error}</FormError>
          <button className="btn btn-block" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
        </form>
      )}
      <Link to="/login" className="muted small">Back to log in</Link>
    </AuthShell>
  );
}
