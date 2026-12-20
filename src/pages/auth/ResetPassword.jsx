import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthShell from './AuthShell';
import { FormError, PageLoader } from '../../components/common/States';
import { useAuth } from '../../contexts/AuthContext';

/** Opened from the email link. Supabase signs the user in with a recovery session first. */
export default function ResetPassword() {
  const { user, loading, updatePassword } = useAuth();
  const navigate = useNavigate();
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (loading) return <PageLoader />;

  const submit = async (e) => {
    e.preventDefault();
    if (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return setError('Use at least 8 characters with letters and a number.');
    if (pw !== confirm) return setError('Passwords do not match.');
    setBusy(true);
    setError('');
    try {
      await updatePassword(pw);
      navigate('/account', { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Set a new password">
      <h1 style={{ fontSize: 32 }}>Set a new password</h1>
      {!user ? (
        <>
          <div className="alert alert-error">This reset link is invalid or has expired.</div>
          <Link className="btn" to="/forgot-password">Request a new link</Link>
        </>
      ) : (
        <form className="stack" onSubmit={submit} noValidate>
          <label className="field">New password<input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></label>
          <label className="field">Confirm new password<input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></label>
          <FormError>{error}</FormError>
          <button className="btn btn-block" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</button>
        </form>
      )}
    </AuthShell>
  );
}
