import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Send, Sparkles, X } from 'lucide-react';
import { useLang } from '../i18n/LanguageContext.jsx';
import { api } from '../services/api.js';

let seq = 0;
const nextId = () => `m${++seq}`;

function Bubble({ message, onPlan }) {
  const { t } = useLang();
  const isUser = message.role === 'user';
  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
          isUser
            ? 'rounded-br-md bg-primary text-white'
            : `rounded-bl-md bg-white shadow-card ${message.error ? 'text-red-700' : 'text-tinta'}`
        }`}>
        <p className="whitespace-pre-line">{message.content}</p>
        {message.source && !message.error && <p className="mt-2 border-t border-garis pt-1.5 text-[10px] font-semibold text-abu">{message.source === 'llm' ? t.chat.sourceLlm : t.chat.sourceRules}</p>}
        {message.notice && <p className="mt-1 text-[10px] text-accent-700">{t.chat.notices[message.notice] || t.chat.notices.default}</p>}
        {message.meta && (
          <button
            type="button"
            onClick={() => onPlan(message.meta)}
            className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-primary bg-primary-50 px-3 py-1.5 text-xs font-bold text-primary-700 transition-colors hover:bg-primary-100">
            {t.chat.planCta} <ArrowRight size={14} />
          </button>
        )}
      </div>
    </div>
  );
}

export default function ChatAssistant() {
  const { t, lang } = useLang();
  const nav = useNavigate();
  const location = useLocation();
  const onPlan = location.pathname === '/rencanakan';
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const [mobileViewport, setMobileViewport] = useState(null);
  const [mobileMode, setMobileMode] = useState(() => window.matchMedia('(max-width: 639px)').matches);

  const close = () => {
    setOpen(false);
    window.requestAnimationFrame(() => triggerRef.current?.focus());
  };

  useEffect(() => {
    if (onPlan) setOpen(false);
  }, [onPlan]);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 639px)');
    const update = () => setMobileMode(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!open) return;
    const id = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => window.clearTimeout(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') { close(); return; }
      if (e.key !== 'Tab' || !mobileMode) return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusable = [...panel.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )].filter((element) => element.getClientRects().length > 0);
      const first = focusable[0];
      const last = focusable.at(-1);
      if (!first || !last) { e.preventDefault(); return; }
      if (!panel.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, mobileMode]);

  useEffect(() => {
    if (!open || !mobileMode) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [open, mobileMode]);

  // Mobile keyboards change the visual viewport independently of the layout viewport.
  useEffect(() => {
    if (!open) return undefined;
    const viewport = window.visualViewport;
    const update = () => {
      if (window.innerWidth >= 640 || !viewport) { setMobileViewport(null); return; }
      setMobileViewport({ top: viewport.offsetTop, height: viewport.height });
    };
    update();
    viewport?.addEventListener('resize', update);
    viewport?.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    return () => {
      viewport?.removeEventListener('resize', update);
      viewport?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [open]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, busy, open]);

  const send = async (raw) => {
    const content = (typeof raw === 'string' ? raw : input).trim();
    if (!content || busy) return;
    const outgoing = [...messages, { id: nextId(), role: 'user', content }];
    setMessages(outgoing);
    setInput('');
    setBusy(true);
    try {
      const res = await api.chat({
        messages: outgoing.map(({ role, content: c }) => ({ role, content: c })),
        language: lang,
      });
      setMessages((prev) => [...prev, { id: nextId(), role: 'assistant', content: res.reply, meta: res.meta, source: res.source, notice: res.notice }]);
    } catch (err) {
      setMessages((prev) => [...prev, { id: nextId(), role: 'assistant', content: err.message || t.errors.generic, error: true }]);
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (e) => { e.preventDefault(); send(); };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  };

  const goPlan = (meta) => {
    setOpen(false);
    nav('/rencanakan', { state: { prefill: meta } });
  };

  // Di halaman Rencanakan ada bilah tombol "Susun itinerary" yang menempel di bawah,
  // jadi widget dinaikkan agar tidak menutupinya.
  const panelPos = onPlan
    ? 'sm:bottom-44 sm:max-h-[calc(100dvh-13rem)]'
    : 'sm:bottom-24 sm:max-h-[calc(100dvh-8rem)]';
  const fabPos = onPlan ? 'bottom-40 sm:bottom-28' : 'bottom-4 sm:bottom-6';

  return (
    <>
      {open && (
        <div
          ref={panelRef}
          id="chat-assistant-panel"
          role="dialog"
          aria-modal={mobileMode ? 'true' : undefined}
          aria-label={t.chat.title}
          style={mobileViewport ? { top: `${mobileViewport.top}px`, height: `${mobileViewport.height}px` } : undefined}
          className={`fixed inset-x-0 top-0 z-50 flex h-[100dvh] max-h-[100dvh] w-auto min-w-0 flex-col overflow-hidden bg-white shadow-float sm:inset-x-auto sm:left-auto sm:right-6 sm:top-auto sm:z-40 sm:h-[min(70dvh,30rem)] sm:w-[min(24rem,calc(100vw-3rem))] sm:rounded-2xl sm:border sm:border-garis ${panelPos}`}>
          <div className="flex shrink-0 items-start justify-between gap-3 bg-primary px-4 pb-3.5 pt-[max(0.875rem,env(safe-area-inset-top))] text-white sm:py-3.5">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-white/15"><Sparkles size={18} /></span>
              <div>
                <p className="text-sm font-bold">{t.chat.title}</p>
                <p className="text-[11px] text-primary-50">{t.chat.subtitle}</p>
              </div>
            </div>
            <button type="button" onClick={close} aria-label={t.chat.close}
              className="grid min-h-11 min-w-11 place-items-center rounded-full transition-colors hover:bg-white/15">
              <X size={18} />
            </button>
          </div>

          <div ref={listRef} aria-live="polite" className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain bg-surface px-3.5 py-4">
            {messages.length === 0 && (
              <>
                <Bubble message={{ role: 'assistant', content: t.chat.greeting }} onPlan={goPlan} />
                <div className="flex flex-wrap gap-2 pt-1">
                  {t.chat.suggestions.map((s) => (
                    <button key={s} type="button" onClick={() => send(s)}
                      className="min-h-11 rounded-full border border-garis bg-white px-3 py-2 text-xs font-semibold text-abu transition-colors hover:border-primary hover:text-primary">
                      {s}
                    </button>
                  ))}
                </div>
              </>
            )}

            {messages.map((m) => <Bubble key={m.id} message={m} onPlan={goPlan} />)}

            {busy && (
              <div className="flex justify-start">
                <div role="status" aria-live="polite"
                  className="flex items-center gap-2 rounded-2xl rounded-bl-md bg-white px-3.5 py-3 shadow-card">
                  <span aria-hidden="true" className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary/25 border-t-primary" />
                  <span className="text-xs font-medium text-abu">{t.chat.sending}</span>
                </div>
              </div>
            )}
          </div>

          <form onSubmit={onSubmit} className="shrink-0 border-t border-garis bg-white px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                maxLength={1000}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder={t.chat.placeholder}
                aria-label={t.chat.placeholder}
                className="field max-h-24 min-h-[4rem] min-w-0 flex-1 resize-none py-2.5 text-base sm:min-h-11 sm:text-sm"
              />
              <button type="submit" disabled={!input.trim() || busy}
                className="btn-primary min-h-11 shrink-0 px-4 py-2.5" aria-label={t.chat.send} aria-busy={busy}>
                <Send size={17} />
                <span>{t.chat.send}</span>
              </button>
            </div>
            <p className="mt-2 text-[11px] leading-snug text-abu">{t.chat.disclaimer}</p>
          </form>
        </div>
      )}

      {!onPlan && (
        <button
          ref={triggerRef}
          type="button"
          onClick={() => { if (open) close(); else setOpen(true); }}
          aria-expanded={open}
          aria-controls="chat-assistant-panel"
          aria-label={open ? t.chat.close : t.chat.open}
          className={`fixed right-4 z-40 h-11 w-11 place-items-center rounded-full px-0 py-0 text-sm font-bold text-white shadow-float transition-colors sm:right-6 sm:inline-flex sm:h-auto sm:w-auto sm:gap-2 sm:px-4 sm:py-3.5 ${open ? 'hidden' : 'grid'} ${fabPos} ${
            open ? 'bg-tinta hover:bg-tinta/90' : 'bg-primary hover:bg-primary-700'
          }`}>
          {open ? <X size={20} /> : <Sparkles size={20} />}
          <span className="sr-only sm:not-sr-only">{open ? t.chat.close : t.chat.open}</span>
        </button>
      )}
    </>
  );
}
