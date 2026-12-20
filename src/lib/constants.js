export const QUOTATION_STATUSES = [
  { value: 'pending_review', label: 'Pending Review', tone: 'accent' },
  { value: 'under_review', label: 'Under Review', tone: 'neutral' },
  { value: 'awaiting_customer_info', label: 'Awaiting Customer Information', tone: 'muted' },
  { value: 'quotation_prepared', label: 'Quotation Prepared', tone: 'neutral' },
  { value: 'awaiting_customer_approval', label: 'Awaiting Customer Approval', tone: 'accent' },
  { value: 'approved', label: 'Approved', tone: 'success' },
  { value: 'in_production', label: 'In Production', tone: 'solid' },
  { value: 'ready_for_pickup', label: 'Ready for Pickup', tone: 'success' },
  { value: 'for_installation', label: 'For Installation', tone: 'success' },
  { value: 'completed', label: 'Completed', tone: 'solid' },
  { value: 'rejected', label: 'Rejected', tone: 'muted' },
  { value: 'cancelled', label: 'Cancelled', tone: 'muted' },
];
export const STATUS = Object.fromEntries(QUOTATION_STATUSES.map((s) => [s.value, s]));
export const statusLabel = (v) => STATUS[v]?.label || v;

/** Customer-facing tracking steps, in order. */
export const TRACKING_STEPS = [
  { key: 'received', label: 'Request received' },
  { key: 'quoted', label: 'Quotation sent' },
  { key: 'approved', label: 'Quotation approved' },
  { key: 'proof', label: 'Proof approved' },
  { key: 'paid', label: 'Payment verified' },
  { key: 'production', label: 'In production' },
  { key: 'ready', label: 'Ready / installing' },
  { key: 'completed', label: 'Completed' },
];

/** Production board columns (statuses that represent active jobs). */
export const BOARD_COLUMNS = [
  { status: 'approved', title: 'Waiting for proof / payment' },
  { status: 'in_production', title: 'In production' },
  { status: 'ready_for_pickup', title: 'Ready for pickup' },
  { status: 'for_installation', title: 'For installation' },
  { status: 'completed', title: 'Completed' },
];

export const PAYMENT_METHODS = {
  gcash: 'GCash',
  maya: 'Maya',
  bank_transfer: 'Bank transfer',
  cash: 'Cash',
};
export const PAYMENT_KINDS = { down_payment: 'Down payment', full_payment: 'Full payment', balance: 'Balance' };
export const PAYMENT_STATUS = {
  submitted: { label: 'To verify', tone: 'accent' },
  verified: { label: 'Verified', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'muted' },
};

export const GALLERY_CATEGORIES = [
  { value: 'signage_branding', label: 'Signage & Branding' },
  { value: 'retail_displays', label: 'Retail Displays' },
  { value: 'custom_boxes', label: 'Custom Boxes' },
  { value: 'other', label: 'Other Stuff' },
];
export const galleryLabel = (v) => GALLERY_CATEGORIES.find((c) => c.value === v)?.label || v;

/** Product list used by the quotation form (matches the catalog seed; catalog items are loaded too). */
export const QUOTATION_PRODUCTS = [
  '3D Lettering / Raised Letters', 'Neon Box', 'LED Signage', 'Acrylic Custom', 'Acrylic Nameplate',
  '3D Acrylic Letters', 'Stainless Steel Letters', 'Custom Signboard', 'Sticker & Printing',
  'Promotional Materials', 'Other / Custom Request',
];

export const ROLES = {
  customer: 'Customer',
  staff: 'Staff',
  installer: 'Installer',
  admin: 'Owner / Admin',
};

export const NOTIFICATION_EVENTS = [
  { event: 'quotation_ready', label: 'Quotation ready' },
  { event: 'quotation_status', label: 'Quotation status changes' },
  { event: 'proof_uploaded', label: 'Design proof uploaded' },
  { event: 'payment_update', label: 'Payment verified or rejected' },
  { event: 'order_ready', label: 'Order ready or installation scheduled' },
  { event: 'new_message', label: 'New message from AJZ' },
];

/** File rules (checked in the browser; storage buckets also enforce size limits). */
export const FILE_RULES = {
  quotation: {
    bucket: 'quotation-attachments',
    maxBytes: 50 * 1024 * 1024,
    maxFiles: 10,
    extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'pdf', 'ai', 'eps', 'svg', 'psd', 'cdr', 'dxf', 'zip'],
    accept: 'image/*,.pdf,.ai,.eps,.svg,.psd,.cdr,.dxf,.zip',
  },
  message: {
    bucket: 'message-attachments',
    maxBytes: 20 * 1024 * 1024,
    maxFiles: 5,
    extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'pdf', 'ai', 'eps', 'svg', 'psd', 'cdr', 'doc', 'docx', 'xls', 'xlsx', 'zip'],
    accept: 'image/*,.pdf,.ai,.eps,.svg,.psd,.cdr,.doc,.docx,.xls,.xlsx,.zip',
  },
  proof: {
    bucket: 'proofs',
    maxBytes: 50 * 1024 * 1024,
    maxFiles: 1,
    extensions: ['pdf', 'jpg', 'jpeg', 'png', 'webp'],
    accept: '.pdf,image/jpeg,image/png,image/webp',
  },
  receipt: {
    bucket: 'payment-receipts',
    maxBytes: 10 * 1024 * 1024,
    maxFiles: 1,
    extensions: ['jpg', 'jpeg', 'png', 'webp', 'heic', 'pdf'],
    accept: 'image/*,.pdf',
  },
  review: {
    bucket: 'review-photos',
    maxBytes: 10 * 1024 * 1024,
    maxFiles: 1,
    extensions: ['jpg', 'jpeg', 'png', 'webp'],
    accept: 'image/jpeg,image/png,image/webp',
  },
  publicImage: {
    maxBytes: 10 * 1024 * 1024,
    maxFiles: 12,
    extensions: ['jpg', 'jpeg', 'png', 'webp'],
    accept: 'image/jpeg,image/png,image/webp',
  },
};
