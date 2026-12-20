import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Minus } from 'lucide-react';
import Seo from '../../components/common/Seo';
import { useSettings } from '../../contexts/SettingsContext';
import { orPlaceholder } from '../../lib/format';

export default function Faq() {
  const { s } = useSettings();
  const [open, setOpen] = useState(0);
  const dp = s('down_payment_percent');
  const faqs = [
    ['How do I get a quotation?', 'Create a free account, fill in the Request a Quotation form and attach your design, photo or sketch. The quotation appears in your dashboard and we notify you when it is ready.'],
    ['How long does a sign take to make?', `It depends on the size and type of sign; your quotation shows the lead time. Typical lead time: ${orPlaceholder(s('lead_time'), 'set by AJZ')}, counted after you approve the proof and your down payment is verified.`],
    ['Can I see the design before you make it?', 'Yes. We upload a design proof to your dashboard. Nothing is cut until you approve it, and you can ask for changes.'],
    ['What files should I send?', 'PDF works best and can be previewed on the site. AI, SVG, EPS, PSD and CorelDRAW (CDR) files are accepted too. A clear photo or a hand sketch with measurements is fine; we can redraw it.'],
    ['How do I pay?', `GCash, Maya or bank transfer. Upload your receipt on the Payments page and we verify it. ${dp ? `A ${dp}% down payment` : 'A down payment'} starts production and the balance is paid before pickup or installation.`],
    ['Do you deliver and install?', `Yes. We install around ${orPlaceholder(s('service_areas'), 'service areas set by AJZ')}. Pickup is available at our shop in Agdao, Davao City.`],
    ['Can I change my order after approving it?', 'Message us as soon as possible. Changes are easiest before production starts; changes after cutting may add cost.'],
    ['Do you take small or one-piece orders?', orPlaceholder(s('minimum_order'), 'Minimum order to be set by AJZ')],
  ];

  return (
    <>
      <Seo title="FAQ" description="Answers about quotations, lead times, files, payments, delivery and installation at AJZ Signages." />
      <section className="container split" style={{ padding: '72px 32px 96px', gap: 56 }}>
        <div className="side-col" style={{ flex: '1 1 320px' }}>
          <div className="label">FAQ</div>
          <h1 className="h1" style={{ margin: 0 }}>Questions, answered</h1>
          <p className="lead">The things customers ask most. Can't find yours? Send us a message.</p>
          <div className="row">
            <Link className="btn" to="/account/messages">Message us</Link>
            <Link className="btn btn-ghost" to="/contact">Contact details</Link>
          </div>
        </div>
        <div className="main-col" style={{ flex: '2 1 560px', gap: 0, borderTop: '1px solid var(--border)' }}>
          {faqs.map(([q, a], i) => (
            <div key={q} className="faq-item">
              <h2 style={{ fontSize: 'inherit', fontWeight: 'inherit' }}>
                <button className="faq-q" aria-expanded={open === i} aria-controls={`faq-${i}`} onClick={() => setOpen(open === i ? -1 : i)}>
                  <span>{q}</span>
                  {open === i ? <Minus size={22} color="var(--red)" aria-hidden /> : <Plus size={22} color="var(--red)" aria-hidden />}
                </button>
              </h2>
              <div id={`faq-${i}`} hidden={open !== i}>
                <p className="muted" style={{ fontSize: 16, lineHeight: 1.7, maxWidth: 720, paddingBottom: 22 }}>{a}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
