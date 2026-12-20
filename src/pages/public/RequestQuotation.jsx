import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { CircleCheck, Lock } from 'lucide-react';
import Seo from '../../components/common/Seo';
import { FileDropzone } from '../../components/common/Files';
import { FormError, FieldError, Spinner } from '../../components/common/States';
import { useAuth } from '../../contexts/AuthContext';
import { useAsync } from '../../hooks/useAsync';
import { listProducts } from '../../services/products';
import { createQuotation } from '../../services/quotations';
import { FILE_RULES, QUOTATION_PRODUCTS } from '../../lib/constants';
import { isEmail, isPhone } from '../../lib/format';

const EMPTY = {
  customer_name: '', customer_email: '', customer_phone: '', business_name: '',
  product_name: '', project_title: '', description: '', quantity: '1', dimensions: '', material: '',
  preferred_color: '', installation_required: 'no', project_location: '', target_date: '', additional_notes: '',
};

function validate(f) {
  const e = {};
  if (!f.customer_name.trim()) e.customer_name = 'Enter your full name.';
  if (!isEmail(f.customer_email)) e.customer_email = 'Enter a valid email address.';
  if (!isPhone(f.customer_phone)) e.customer_phone = 'Enter a valid contact number.';
  if (!f.product_name) e.product_name = 'Choose a product or service.';
  if (!f.project_title.trim()) e.project_title = 'Give your project a short title.';
  if (f.description.trim().length < 10) e.description = 'Describe what you need (at least 10 characters).';
  const qty = Number(f.quantity);
  if (!Number.isInteger(qty) || qty < 1 || qty > 100000) e.quantity = 'Quantity must be a whole number from 1.';
  if (f.installation_required === 'yes' && !f.project_location.trim()) e.project_location = 'Tell us where to install.';
  if (f.target_date && new Date(f.target_date) < new Date(new Date().toDateString())) e.target_date = 'Choose a date from today onward.';
  return e;
}

export default function RequestQuotation() {
  const { user, profile, loading } = useAuth();
  const location = useLocation();
  const [params] = useSearchParams();
  const catalog = useAsync(() => listProducts(), []);
  const [form, setForm] = useState(EMPTY);
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [done, setDone] = useState(null);

  useEffect(() => {
    if (profile) {
      setForm((f) => ({
        ...f,
        customer_name: f.customer_name || profile.full_name || '',
        customer_email: f.customer_email || profile.email || '',
        customer_phone: f.customer_phone || profile.phone || '',
        business_name: f.business_name || profile.business_name || '',
      }));
    }
  }, [profile]);

  const options = useMemo(() => {
    const names = new Set([...(catalog.data || []).map((p) => p.name), ...QUOTATION_PRODUCTS]);
    names.delete('Other / Custom Request');
    return [...names, 'Other / Custom Request'];
  }, [catalog.data]);

  useEffect(() => {
    const p = params.get('product');
    if (p) setForm((f) => ({ ...f, product_name: p }));
  }, [params]);

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const v = validate(form);
    setErrors(v);
    setFormError('');
    if (Object.keys(v).length) {
      setFormError('Please fix the highlighted fields.');
      document.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }
    setSubmitting(true);
    const product = catalog.data?.find((p) => p.name === form.product_name);
    const fields = {
      customer_id: user.id,
      product_id: product?.id || null,
      product_name: form.product_name,
      project_title: form.project_title.trim(),
      description: form.description.trim(),
      quantity: Number(form.quantity),
      dimensions: form.dimensions.trim() || null,
      material: form.material.trim() || null,
      preferred_color: form.preferred_color.trim() || null,
      installation_required: form.installation_required === 'yes',
      project_location: form.project_location.trim() || null,
      target_date: form.target_date || null,
      additional_notes: form.additional_notes.trim() || null,
      customer_name: form.customer_name.trim(),
      customer_email: form.customer_email.trim(),
      customer_phone: form.customer_phone.trim(),
      business_name: form.business_name.trim() || null,
    };
    try {
      const q = await createQuotation(fields, files, user.id);
      setDone(q);
      window.scrollTo(0, 0);
    } catch (err) {
      if (err.quotation) {
        setDone({ ...err.quotation, warning: err.message });
        window.scrollTo(0, 0);
      } else setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const field = (k) => ({ value: form[k], onChange: set(k), 'aria-invalid': errors[k] ? 'true' : undefined, 'aria-describedby': errors[k] ? `${k}-err` : undefined });
  const err = (k) => <FieldError><span id={`${k}-err`}>{errors[k]}</span></FieldError>;

  return (
    <>
      <Seo title="Request a Quotation" description="Tell AJZ Signages about your signage, acrylic or printing project and get a quotation." />
      <section className="container stack-lg" style={{ padding: '64px 32px 96px' }}>
        <div>
          <div className="label">Request a Quotation</div>
          <h1 className="h1" style={{ marginBottom: 12 }}>Tell us about your project</h1>
          {user && <p className="lead">Signed in as <span style={{ color: 'var(--white)' }}>{profile?.email}</span>. You can track this request from your dashboard.</p>}
        </div>

        {!loading && !user && (
          <div className="card" style={{ maxWidth: 720 }}>
            <Lock size={28} color="var(--red)" aria-hidden />
            <h2 style={{ fontSize: 24 }}>Log in to send a request</h2>
            <p className="muted">An account lets you upload files, get your quotation, approve designs and track your order. Browsing the site does not need an account.</p>
            <div className="row">
              <Link className="btn" to="/register" state={{ from: location.pathname + location.search }}>Create an account</Link>
              <Link className="btn btn-ghost" to="/login" state={{ from: location.pathname + location.search }}>Log in</Link>
            </div>
          </div>
        )}

        {done && (
          <div className="card" style={{ maxWidth: 760, borderColor: 'var(--red)' }} role="status">
            <CircleCheck size={36} color="var(--red)" aria-hidden />
            <h2 style={{ fontSize: 28 }}>Request submitted</h2>
            <p className="muted">
              Your reference number is <strong style={{ color: 'var(--white)', fontSize: 18 }}>{done.reference_number}</strong>. Status: <strong style={{ color: 'var(--white)' }}>Pending Review</strong>. The AJZ team has been notified in their dashboard.
            </p>
            {done.warning && <div className="alert alert-error">{done.warning}</div>}
            <div className="row">
              <Link className="btn" to={`/account/quotations/${done.id}`}>View in dashboard</Link>
              <button className="btn btn-ghost" onClick={() => { setDone(null); setForm({ ...EMPTY, customer_name: form.customer_name, customer_email: form.customer_email, customer_phone: form.customer_phone, business_name: form.business_name }); setFiles([]); }}>New request</button>
            </div>
          </div>
        )}

        {user && !done && (
          <form className="split" onSubmit={submit} noValidate>
            <div className="main-col">
              <fieldset className="card" style={{ margin: 0 }}>
                <legend className="sr-only">Customer information</legend>
                <h2>Customer information</h2>
                <div className="form-grid">
                  <label className="field">Full name<input autoComplete="name" maxLength={120} {...field('customer_name')} />{err('customer_name')}</label>
                  <label className="field">Email address<input type="email" autoComplete="email" maxLength={200} {...field('customer_email')} />{err('customer_email')}</label>
                  <label className="field">Contact number<input type="tel" autoComplete="tel" maxLength={30} placeholder="09XX XXX XXXX" {...field('customer_phone')} />{err('customer_phone')}</label>
                  <label className="field">Business name <span className="opt">Optional</span><input autoComplete="organization" maxLength={120} {...field('business_name')} /></label>
                </div>
              </fieldset>

              <fieldset className="card" style={{ margin: 0 }}>
                <legend className="sr-only">Project information</legend>
                <h2>Project information</h2>
                <div className="form-grid">
                  <label className="field">Product / service
                    <select {...field('product_name')}>
                      <option value="">Choose one</option>
                      {options.map((o) => <option key={o}>{o}</option>)}
                    </select>
                    {err('product_name')}
                  </label>
                  <label className="field">Project title<input maxLength={160} placeholder="e.g. Storefront sign for our cafe" {...field('project_title')} />{err('project_title')}</label>
                </div>
                <label className="field">Description<textarea rows={4} maxLength={5000} placeholder="What should the sign say, where will it go, and how should it look?" {...field('description')} />{err('description')}</label>
                <div className="form-grid">
                  <label className="field">Quantity<input type="number" min="1" step="1" inputMode="numeric" {...field('quantity')} />{err('quantity')}</label>
                  <label className="field">Preferred dimensions <span className="opt">Optional</span><input maxLength={200} placeholder="e.g. 120 × 40 cm" {...field('dimensions')} /></label>
                  <label className="field">Material preference <span className="opt">Optional</span><input maxLength={200} placeholder="e.g. Acrylic, stainless" {...field('material')} /></label>
                  <label className="field">Preferred color <span className="opt">Optional</span><input maxLength={200} placeholder="e.g. Red letters, black base" {...field('preferred_color')} /></label>
                </div>
                <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
                  <legend className="small bold" style={{ marginBottom: 6 }}>Installation required?</legend>
                  <div className="row">
                    <label className="check"><input type="radio" name="inst" value="yes" checked={form.installation_required === 'yes'} onChange={set('installation_required')} /> Yes</label>
                    <label className="check"><input type="radio" name="inst" value="no" checked={form.installation_required === 'no'} onChange={set('installation_required')} /> No</label>
                  </div>
                </fieldset>
                <div className="form-grid">
                  <label className="field">Delivery or installation location {form.installation_required === 'no' && <span className="opt">Optional</span>}<input maxLength={300} placeholder="Barangay, city" {...field('project_location')} />{err('project_location')}</label>
                  <label className="field">Target completion date <span className="opt">Optional</span><input type="date" {...field('target_date')} />{err('target_date')}</label>
                </div>
              </fieldset>

              <section className="card">
                <h2>Design reference</h2>
                <p className="muted small">Images, PDF or design files. PDF is easiest for us to preview online; CorelDRAW (.cdr), AI and PSD files are fine too.</p>
                <FileDropzone rule={FILE_RULES.quotation} files={files} onChange={setFiles} />
              </section>

              <section className="card">
                <h2>Additional notes</h2>
                <label className="field">Special instructions or other requirements <span className="opt">Optional</span><textarea rows={3} maxLength={3000} {...field('additional_notes')} /></label>
              </section>
            </div>

            <aside className="side-col" style={{ position: 'sticky', top: 96 }}>
              <div className="card">
                <h2>What happens next</h2>
                <ol className="stack-sm muted small" style={{ margin: 0, paddingLeft: 18 }}>
                  <li>We review your details and files.</li>
                  <li>You get a quotation in your dashboard and a notification.</li>
                  <li>Approve it, approve the design proof, then pay the down payment.</li>
                </ol>
                <FormError>{formError}</FormError>
                <button className="btn btn-block" type="submit" disabled={submitting}>
                  {submitting ? <><Spinner size={18} label="Submitting" /> Submitting…</> : 'Submit Request'}
                </button>
                <p className="muted xs">Required fields are checked before sending. Files upload securely to private storage.</p>
              </div>
            </aside>
          </form>
        )}
      </section>
    </>
  );
}
