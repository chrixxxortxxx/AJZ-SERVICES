import { supabase, unwrap } from '../lib/supabase';
import { uploadFile, removeFiles } from '../lib/files';
import { FILE_RULES } from '../lib/constants';

/**
 * Create a quotation request and upload its attachments.
 * If any upload fails, files already uploaded are removed and the error is thrown, but the
 * quotation itself is kept (the customer can add files later from their dashboard).
 */
export async function createQuotation(fields, files, userId) {
  const q = unwrap(await supabase.from('quotations').insert(fields).select('id, reference_number').single());
  const uploaded = [];
  try {
    for (const f of files) {
      const up = await uploadFile(FILE_RULES.quotation.bucket, `${userId}/${q.id}`, f);
      uploaded.push(up);
    }
    if (uploaded.length) {
      unwrap(
        await supabase.from('quotation_attachments').insert(
          uploaded.map((u) => ({ quotation_id: q.id, file_name: u.name, file_path: u.path, file_type: u.type, file_size: u.size })),
        ),
      );
    }
  } catch (e) {
    await removeFiles(FILE_RULES.quotation.bucket, uploaded.map((u) => u.path));
    const err = new Error(`Your request ${q.reference_number} was saved, but the files did not upload: ${e.message} You can add them from your dashboard.`);
    err.quotation = q;
    throw err;
  }
  return q;
}

export async function addAttachments(quotation, files) {
  const uploaded = [];
  for (const f of files) uploaded.push(await uploadFile(FILE_RULES.quotation.bucket, `${quotation.customer_id}/${quotation.id}`, f));
  if (uploaded.length) {
    unwrap(await supabase.from('quotation_attachments').insert(uploaded.map((u) => ({ quotation_id: quotation.id, file_name: u.name, file_path: u.path, file_type: u.type, file_size: u.size }))));
  }
}

export async function getQuotationFull(id) {
  const q = unwrap(
    await supabase
      .from('quotations')
      .select('*, attachments:quotation_attachments(*), history:quotation_history(*), proofs(*, comments:proof_comments(*)), payments(*), installations(*), review:reviews(*)')
      .eq('id', id)
      .maybeSingle(),
  );
  if (!q) return null;
  q.history = (q.history || []).sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  q.proofs = (q.proofs || []).sort((a, b) => a.version - b.version).map((p) => ({ ...p, comments: (p.comments || []).sort((a, b) => new Date(a.created_at) - new Date(b.created_at)) }));
  q.payments = (q.payments || []).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  q.installations = (q.installations || []).sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at));
  q.review = Array.isArray(q.review) ? q.review[0] || null : q.review;
  return q;
}

/** Which tracking steps are done, derived from status, proofs and payments. */
export function trackingProgress(q) {
  const order = ['pending_review', 'under_review', 'awaiting_customer_info', 'quotation_prepared', 'awaiting_customer_approval', 'approved', 'in_production', 'ready_for_pickup', 'for_installation', 'completed'];
  const at = order.indexOf(q.status);
  const proofOk = (q.proofs || []).some((p) => p.status === 'approved');
  const paidOk = (q.payments || []).some((p) => p.status === 'verified');
  return {
    received: true,
    quoted: at >= order.indexOf('quotation_prepared'),
    approved: at >= order.indexOf('approved'),
    proof: proofOk,
    paid: paidOk,
    production: at >= order.indexOf('in_production'),
    ready: at >= order.indexOf('ready_for_pickup'),
    completed: q.status === 'completed',
  };
}

export function paidTotal(q) {
  return (q.payments || []).filter((p) => p.status === 'verified').reduce((s, p) => s + Number(p.amount), 0);
}
