import { useParams, useLocation, Link } from 'react-router-dom';
import { Printer, ChevronLeft } from 'lucide-react';
import Seo from '../../components/common/Seo';
import { AsyncView } from '../../components/common/States';
import { useAsync } from '../../hooks/useAsync';
import { useSettings } from '../../contexts/SettingsContext';
import { supabase, unwrap } from '../../lib/supabase';
import { date, dateTime, money, orPlaceholder } from '../../lib/format';

/** Printable quotation. Use the browser's Print → Save as PDF to download it. */
export default function QuotationDocument() {
  const { id } = useParams();
  const { pathname } = useLocation();
  const { s } = useSettings();
  const back = pathname.replace(/\/document$/, '');
  const state = useAsync(async () => unwrap(await supabase.from('quotations').select('*').eq('id', id).maybeSingle()), [id]);
  const dp = s('down_payment_percent');
  const gcash = s('gcash', {});
  const bank = s('bank', {});

  return (
    <AsyncView state={state} empty={(d) => !d} emptyTitle="Quotation not found">
      {(q) => {
        const lines = Array.isArray(q.quote_breakdown) && q.quote_breakdown.length ? q.quote_breakdown : [{ description: `${q.product_name}: ${q.project_title}`, qty: q.quantity, unit_price: null }];
        return (
          <>
            <Seo title={`Quotation ${q.reference_number}`} noindex />
            <div className="row-between no-print">
              <Link to={back} className="row muted small" style={{ textDecoration: 'none' }}><ChevronLeft size={16} aria-hidden /> Back</Link>
              <button className="btn" onClick={() => window.print()}><Printer size={18} aria-hidden /> Print or save as PDF</button>
            </div>
            <div className="doc">
              <div className="row-between" style={{ alignItems: 'flex-start', borderBottom: '3px solid var(--red)', paddingBottom: 20 }}>
                <div>
                  <div className="row"><span className="brand-mark" style={{ color: '#fff' }}>AJZ</span><strong style={{ letterSpacing: '0.08em' }}>SIGNAGES MAKING SERVICES</strong></div>
                  <div style={{ color: '#555', marginTop: 10, lineHeight: 1.6 }}>{s('address', 'Agdao, Davao City, Davao Region, Philippines')}<br />{orPlaceholder(s('phone'), 'Phone')} · {orPlaceholder(s('email'), 'Email')}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <h1 style={{ fontSize: 26, fontWeight: 800, letterSpacing: '0.04em', color: '#111' }}>QUOTATION</h1>
                  <div style={{ color: '#555', marginTop: 6, lineHeight: 1.6 }}>No. {q.reference_number}<br />Date: {date(q.updated_at)}{q.valid_until && <><br />Valid until: {date(q.valid_until)}</>}</div>
                </div>
              </div>
              <div className="grid-2" style={{ gap: 24 }}>
                <div><div className="doc-label">PREPARED FOR</div><div style={{ marginTop: 6, lineHeight: 1.6 }}><b>{q.customer_name}</b>{q.business_name && <><br />{q.business_name}</>}<br />{q.customer_phone} · {q.customer_email}</div></div>
                <div><div className="doc-label">PROJECT</div><div style={{ marginTop: 6, lineHeight: 1.6 }}><b>{q.project_title}</b><br />{q.installation_required ? `Installation: ${q.project_location || '—'}` : 'Pickup / delivery'}{q.expected_completion && <><br />Expected completion: {date(q.expected_completion)}</>}</div></div>
              </div>
              <table>
                <thead><tr><th scope="col" style={{ width: '52%' }}>Description</th><th scope="col" className="num" style={{ width: '10%' }}>Qty</th><th scope="col" className="num" style={{ width: '18%' }}>Unit price</th><th scope="col" className="num" style={{ width: '20%' }}>Amount</th></tr></thead>
                <tbody>
                  {lines.map((l, i) => (
                    <tr key={i}>
                      <td>{l.description}</td>
                      <td className="num">{l.qty || 1}</td>
                      <td className="num">{l.unit_price !== null && l.unit_price !== undefined ? money(l.unit_price) : '—'}</td>
                      <td className="num">{l.unit_price !== null && l.unit_price !== undefined ? money(Number(l.unit_price) * Number(l.qty || 1)) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr><th scope="row" style={{ textAlign: 'left', padding: 12, background: 'none', color: '#111', fontSize: 16, borderTop: '2px solid #111' }}>Total</th><td style={{ borderTop: '2px solid #111' }} /><td style={{ borderTop: '2px solid #111' }} /><td className="num" style={{ fontSize: 16, fontWeight: 800, borderTop: '2px solid #111' }}>{money(q.quoted_amount)}</td></tr>
                </tfoot>
              </table>
              <div className="grid-2" style={{ gap: 24, lineHeight: 1.6 }}>
                <div><div className="doc-label">PAYMENT TERMS</div><div style={{ marginTop: 6, color: '#333' }}>{dp ? `${dp}% down payment to start production` : 'Down payment to start production'}, balance before pickup or installation. GCash: {orPlaceholder(gcash.number, 'number')} ({orPlaceholder(gcash.name, 'name')}). Bank: {orPlaceholder(bank.bank, 'bank')} {orPlaceholder(bank.number, 'account no.')}.</div></div>
                <div><div className="doc-label">NOTES</div><div style={{ marginTop: 6, color: '#333', whiteSpace: 'pre-wrap' }}>{q.admin_response || 'Production starts after proof approval and verified down payment.'}</div></div>
              </div>
              <div className="row-between" style={{ alignItems: 'flex-end', borderTop: '1px solid #ddd', paddingTop: 20, color: '#555' }}>
                <div>{q.customer_decision_at && q.status !== 'cancelled' ? <>Approved online by customer: <b style={{ color: '#111' }}>{dateTime(q.customer_decision_at)}</b></> : 'Not yet approved by customer'}</div>
                <div style={{ textAlign: 'center' }}><div style={{ width: 200, borderBottom: '1px solid #111', height: 36 }} /><div style={{ marginTop: 6 }}>AJZ Signages Making Services</div></div>
              </div>
              <div style={{ color: '#888', fontSize: 11, textAlign: 'center' }}>This quotation is not an official receipt.</div>
            </div>
          </>
        );
      }}
    </AsyncView>
  );
}
