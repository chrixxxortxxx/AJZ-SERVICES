import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import AuthShell from './AuthShell';
import { FormError, FieldError } from '../../components/common/States';
import { useAuth } from '../../contexts/AuthContext';
import { isEmail, isPhone } from '../../lib/format';

function validate(f) {
  const e = {};
  if (f.fullName.trim().length < 2) e.fullName = 'Enter your full name.';
  if (!isEmail(f.email)) e.email = 'Enter a valid email address.';
  if (!isPhone(f.phone)) e.phone = 'Enter a valid contact number.';
  if (f.password.length < 8) e.password = 'Use at least 8 characters.';
  else if (!/[A-Za-z]/.test(f.password) || !/\d/.test(f.password)) e.password = 'Use letters and at least one number.';
  if (f.confirm !== f.password) e.confirm = 'Passwords do not match.';
  return e;
}

export default function Register() {
  const { signUp } = useAuth();
  const location = useLocation();
  const [f, setF] = useState({ fullName: '', email: '', phone: '', password: '', confirm: '', agree: false });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const v = validate(f);
    setErrors(v);
    if (Object.keys(v).length) return;
    if (!f.agree) return setError('Please agree to the Privacy Policy to continue.');
    setBusy(true);
    setError('');
    try {
      await signUp(f);
      setSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <AuthShell title="Check your email">
        <MailCheck size={36} color="var(--red)" aria-hidden />
        <h1 style={{ fontSize: 32 }}>Check your email</h1>
        <p className="muted">We sent a verification link to <strong style={{ color: 'var(--white)' }}>{f.email}</strong>. Open it to activate your account, then log in.</p>
        <Link className="btn" to="/login" state={location.state}>Go to log in</Link>
      </AuthShell>
    );
  }

  const input = (k) => ({ value: f[k], onChange: set(k), 'aria-invalid': errors[k] ? 'true' : undefined });
  return (
    <AuthShell title="Create an account">
      <h1 style={{ fontSize: 32 }}>Create your account</h1>
      <form className="stack" onSubmit={submit} noValidate>
        <label className="field">Full name<input autoComplete="name" maxLength={120} {...input('fullName')} /><FieldError>{errors.fullName}</FieldError></label>
        <label className="field">Email<input type="email" autoComplete="email" {...input('email')} /><FieldError>{errors.email}</FieldError></label>
        <label className="field">Contact number<input type="tel" autoComplete="tel" maxLength={30} {...input('phone')} /><FieldError>{errors.phone}</FieldError></label>
        <label className="field">Password<input type="password" autoComplete="new-password" {...input('password')} /><span className="hint">At least 8 characters, with letters and a number.</span><FieldError>{errors.password}</FieldError></label>
        <label className="field">Confirm password<input type="password" autoComplete="new-password" {...input('confirm')} /><FieldError>{errors.confirm}</FieldError></label>
        <label className="check small"><input type="checkbox" checked={f.agree} onChange={set('agree')} /> I agree to the <Link to="/privacy" target="_blank">Privacy Policy</Link></label>
        <FormError>{error}</FormError>
        <button className="btn btn-block" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
      </form>
      <p className="muted small">Already have an account? <Link to="/login" state={location.state}>Log in</Link></p>
    </AuthShell>
  );
}
