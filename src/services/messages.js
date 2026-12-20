import { supabase, unwrap } from '../lib/supabase';
import { uploadFile, removeFiles } from '../lib/files';
import { FILE_RULES } from '../lib/constants';

export async function listThread(customerId, quotationId) {
  let q = supabase.from('messages').select('*, attachments:message_attachments(*)').eq('customer_id', customerId).order('created_at');
  q = quotationId ? q.eq('quotation_id', quotationId) : q.is('quotation_id', null);
  return unwrap(await q);
}

/** Send a message with optional attachments (uploaded first, then linked). */
export async function sendMessage({ customerId, quotationId, body, files }) {
  const folder = `${customerId}/${quotationId || 'general'}`;
  const uploaded = [];
  try {
    for (const f of files) uploaded.push(await uploadFile(FILE_RULES.message.bucket, folder, f));
    const msg = unwrap(
      await supabase.from('messages').insert({ customer_id: customerId, quotation_id: quotationId || null, body: body.trim() }).select().single(),
    );
    let attachments = [];
    if (uploaded.length) {
      attachments = unwrap(
        await supabase
          .from('message_attachments')
          .insert(uploaded.map((u) => ({ message_id: msg.id, file_name: u.name, file_path: u.path, file_type: u.type, file_size: u.size })))
          .select(),
      );
    }
    return { ...msg, attachments };
  } catch (e) {
    await removeFiles(FILE_RULES.message.bucket, uploaded.map((u) => u.path));
    throw e;
  }
}

export async function markThreadRead(customerId, quotationId) {
  await supabase.rpc('mark_thread_read', { p_customer: customerId, p_quotation: quotationId || null });
}

/** Conversations for the admin inbox: latest message per (customer, quotation). */
export async function listConversations() {
  const rows = unwrap(
    await supabase
      .from('messages')
      .select('id, customer_id, quotation_id, sender_id, body, read_at, created_at, customer:profiles!messages_customer_id_fkey(id, full_name, email), quotation:quotations(id, reference_number, project_title)')
      .order('created_at', { ascending: false })
      .limit(500),
  );
  const map = new Map();
  for (const m of rows) {
    const key = `${m.customer_id}:${m.quotation_id || 'general'}`;
    if (!map.has(key)) map.set(key, { key, customer: m.customer, quotation: m.quotation, customer_id: m.customer_id, quotation_id: m.quotation_id, last: m, unread: 0 });
    const c = map.get(key);
    if (!m.read_at && m.sender_id === m.customer_id) c.unread += 1;
  }
  return [...map.values()];
}
