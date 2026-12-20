import { supabase, unwrap } from '../lib/supabase';
import { uploadFile, removeFiles } from '../lib/files';
import { FILE_RULES } from '../lib/constants';

export async function submitPayment({ quotation, method, kind, amount, referenceNo, paidOn, receipt }) {
  const up = await uploadFile(FILE_RULES.receipt.bucket, `${quotation.customer_id}/${quotation.id}`, receipt);
  try {
    return unwrap(
      await supabase
        .from('payments')
        .insert({
          quotation_id: quotation.id,
          customer_id: quotation.customer_id,
          method,
          kind,
          amount: Number(amount),
          reference_no: referenceNo.trim(),
          paid_on: paidOn || null,
          receipt_path: up.path,
        })
        .select()
        .single(),
    );
  } catch (e) {
    await removeFiles(FILE_RULES.receipt.bucket, [up.path]);
    throw e;
  }
}
