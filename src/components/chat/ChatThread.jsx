import { useCallback, useEffect, useRef, useState } from 'react';
import { Paperclip, Send } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { listThread, sendMessage, markThreadRead } from '../../services/messages';
import { validateFiles } from '../../lib/files';
import { FILE_RULES } from '../../lib/constants';
import { dateTime } from '../../lib/format';
import { useAuth } from '../../contexts/AuthContext';
import { PendingChip, AttachmentCard } from '../common/Files';
import { Spinner, ErrorState } from '../common/States';

/**
 * One conversation between a customer and AJZ, optionally tied to a quotation.
 * Live via Supabase Realtime; supports attaching, pasting and dropping files.
 */
export default function ChatThread({ customerId, quotationId = null, customerName = 'Customer', title, subtitle, headerAction }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [files, setFiles] = useState([]);
  const [fileError, setFileError] = useState('');
  const [sending, setSending] = useState(false);
  const [drag, setDrag] = useState(false);
  const bodyRef = useRef(null);
  const reloadTimer = useRef(null);
  const rule = FILE_RULES.message;

  const load = useCallback(async () => {
    try {
      const rows = await listThread(customerId, quotationId);
      setMessages(rows);
      setError('');
      markThreadRead(customerId, quotationId);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [customerId, quotationId]);

  useEffect(() => {
    setLoading(true);
    setMessages([]);
    load();
    const channel = supabase
      .channel(`thread:${customerId}:${quotationId || 'general'}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `customer_id=eq.${customerId}` }, (payload) => {
        if ((payload.new.quotation_id || null) !== (quotationId || null)) return;
        // Attachments are linked right after the message row, so reload shortly after.
        clearTimeout(reloadTimer.current);
        reloadTimer.current = setTimeout(load, 700);
      })
      .subscribe();
    return () => {
      clearTimeout(reloadTimer.current);
      supabase.removeChannel(channel);
    };
  }, [customerId, quotationId, load]);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight });
  }, [messages.length]);

  const addFiles = (list) => {
    const v = validateFiles(list, rule, files.length);
    setFileError(v.error);
    if (v.ok) setFiles((f) => [...f, ...Array.from(list)]);
  };

  const send = async (e) => {
    e?.preventDefault();
    if (sending || (!draft.trim() && !files.length)) return;
    setSending(true);
    setFileError('');
    try {
      const msg = await sendMessage({ customerId, quotationId, body: draft, files });
      setMessages((m) => (m.some((x) => x.id === msg.id) ? m : [...m, msg]));
      setDraft('');
      setFiles([]);
    } catch (err) {
      setFileError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="chat" aria-label={title || 'Conversation'}>
      <div className="chat-head">
        <div>
          <div style={{ fontWeight: 700 }}>{title}</div>
          {subtitle && <div className="muted small">{subtitle}</div>}
        </div>
        {headerAction}
      </div>
      <div
        ref={bodyRef}
        className={`chat-body ${drag ? 'drag' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          addFiles(e.dataTransfer.files);
        }}
        aria-live="polite"
      >
        {loading && <div className="row muted"><Spinner /> Loading messages…</div>}
        {error && <ErrorState error={error} onRetry={load} />}
        {!loading && !error && messages.length === 0 && <p className="muted small">No messages yet. Say hello, or attach your design.</p>}
        {messages.map((m) => {
          const mine = m.sender_id === user?.id;
          const fromCustomer = m.sender_id === customerId;
          return (
            <div key={m.id} className={`msg ${mine ? 'mine' : ''}`}>
              {m.body && <div className="bubble">{m.body}</div>}
              {(m.attachments || []).map((a) => (
                <div key={a.id} style={{ maxWidth: 'min(72%, 320px)', width: '100%' }}>
                  <AttachmentCard bucket={rule.bucket} path={a.file_path} name={a.file_name} type={a.file_type} size={a.file_size} />
                </div>
              ))}
              <div className="msg-meta">
                {fromCustomer ? customerName : 'AJZ Signages'} · {dateTime(m.created_at)}
                {mine && m.read_at ? ' · Seen' : ''}
              </div>
            </div>
          );
        })}
      </div>
      <form className="chat-compose" onSubmit={send}>
        {files.length > 0 && (
          <div className="file-chips">
            {files.map((f, i) => <PendingChip key={i} file={f} onRemove={() => setFiles((x) => x.filter((_, j) => j !== i))} />)}
          </div>
        )}
        {fileError && <span className="field-error" role="alert">{fileError}</span>}
        <div className="row">
          <label className="attach-label" title="Attach images, screenshots, PDFs or design files">
            <Paperclip size={20} aria-hidden />
            <span className="sr-only">Attach files</span>
            <input
              type="file"
              multiple
              accept={rule.accept}
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </label>
          <label className="sr-only" htmlFor={`compose-${customerId}`}>Message</label>
          <textarea
            id={`compose-${customerId}`}
            className="input grow"
            rows={1}
            style={{ minHeight: 44, maxHeight: 140, resize: 'vertical' }}
            placeholder="Type a message, or paste a screenshot"
            value={draft}
            maxLength={4000}
            onChange={(e) => setDraft(e.target.value)}
            onPaste={(e) => {
              const pasted = e.clipboardData?.files;
              if (pasted?.length) {
                e.preventDefault();
                addFiles(pasted);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) send(e);
            }}
          />
          <button className="btn" type="submit" disabled={sending || (!draft.trim() && !files.length)}>
            {sending ? <Spinner size={18} label="Sending" /> : <Send size={18} aria-hidden />} Send
          </button>
        </div>
      </form>
    </section>
  );
}
