import Seo from '../../components/common/Seo';
import { useSettings } from '../../contexts/SettingsContext';
import { orPlaceholder } from '../../lib/format';

export default function Privacy() {
  const { s } = useSettings();
  return (
    <>
      <Seo title="Privacy Policy" description="How AJZ Signages collects, uses and protects your personal information." />
      <article className="container stack-lg" style={{ maxWidth: 860, padding: '72px 32px 96px', fontSize: 16, lineHeight: 1.75 }}>
        <div>
          <div className="label">Legal</div>
          <h1 className="h1" style={{ marginBottom: 0 }}>Privacy Policy</h1>
        </div>
        <div className="alert alert-info small">
          Draft for AJZ to complete and have reviewed before launch. It should follow the Philippine Data Privacy Act of 2012 (Republic Act No. 10173).
        </div>
        <section className="stack-sm">
          <h2 style={{ fontSize: 22 }}>What we collect</h2>
          <p className="muted">Your name, email, mobile number and business name; the details and files you send with a quotation request; your messages with us; and payment receipts you upload.</p>
        </section>
        <section className="stack-sm">
          <h2 style={{ fontSize: 22 }}>Why we collect it</h2>
          <p className="muted">To prepare quotations, make and install your order, verify payments, and contact you about your order. We do not sell your information.</p>
        </section>
        <section className="stack-sm">
          <h2 style={{ fontSize: 22 }}>Who can see it</h2>
          <p className="muted">Only AJZ staff who need it for your order. The website runs on service providers (Supabase for the database and file storage, Vercel for hosting) who store data on our behalf. Your files are kept in private storage and opened only through short-lived links.</p>
        </section>
        <section className="stack-sm">
          <h2 style={{ fontSize: 22 }}>How long we keep it</h2>
          <p className="muted">{orPlaceholder(s('privacy_retention'), 'Retention period set by AJZ')}, or as required by law for business records.</p>
        </section>
        <section className="stack-sm">
          <h2 style={{ fontSize: 22 }}>Your rights</h2>
          <p className="muted">You can see and correct your details in Account Settings, and ask us to provide a copy of your information or to delete your account by messaging us.</p>
        </section>
        <section className="stack-sm">
          <h2 style={{ fontSize: 22 }}>Contact</h2>
          <p className="muted">Data protection contact: {orPlaceholder(s('privacy_contact'), 'Name and email set by AJZ')}.</p>
        </section>
      </article>
    </>
  );
}
