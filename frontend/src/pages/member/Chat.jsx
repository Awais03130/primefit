import { useEffect, useRef, useState } from 'react';
import { SendHorizontal } from 'lucide-react';
import { api, errorMessage } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { timeAgo } from '../../lib/format.js';
import { ErrorNote, Loading, PageHeader } from '../../components/ui.jsx';
import { HOST } from '../../assets/art.js';

function Face({ className = 'h-8 w-8' }) {
  return <img src={HOST.avatar} alt="" className={`${className} shrink-0 select-none rounded-full bg-brand-soft-2 object-cover object-top`} />;
}

const STARTERS = ['What should I eat tonight?', 'How much protein do I have left today?', 'Which snack fits my calories today?', 'Is a chicken shawarma okay for dinner?'];

function FoodChips({ foods }) {
  if (!foods?.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {foods.map((f) => (
        <span key={f._id} className="inline-flex items-center gap-1.5 rounded-full bg-paper px-2.5 py-1 text-[12.5px]">
          <span className="font-semibold">{f.name}</span>
          <span className="text-steel">{Math.round(f.calories)} kcal · {Math.round(f.protein)} g P</span>
        </span>
      ))}
    </div>
  );
}

export default function Chat() {
  const history = useApi('/chat/history');
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const end = useRef(null);

  useEffect(() => {
    if (history.data) setMessages(history.data.items.map((m) => ({ ...m, foods: m.foodIds })));
  }, [history.data]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [messages, busy]);

  const send = async (msg) => {
    const q = (msg ?? text).trim();
    if (!q) return;
    setText('');
    setError(null);
    setMessages((m) => [...m, { _id: `tmp${Date.now()}`, role: 'user', text: q, createdAt: new Date().toISOString() }]);
    setBusy(true);
    try {
      const r = await api.post('/chat', { message: q });
      setMessages((m) => [...m, { ...r.data.reply, foods: r.data.foods }]);
    } catch (e) {
      setError(errorMessage(e));
      setMessages((m) => m.slice(0, -1));
      setText(q);
    } finally {
      setBusy(false);
    }
  };

  if (history.loading && !history.data) return <Loading label="Loading chat" />;
  return (
    <div className="flex flex-col">
      <PageHeader title="Food assistant" />
      <div className="panel flex h-[calc(100dvh-15rem)] min-h-[440px] flex-col lg:h-[calc(100dvh-10.5rem)]">
        <div className="flex items-center gap-3 border-b border-rule px-4 py-3 sm:px-5">
          <Face className="h-11 w-11" />
          <div className="min-w-0">
            <p className="font-display text-[17px] font-bold leading-tight">Gymly</p>
            <p className="flex items-center gap-1.5 text-[13px] text-steel">
              <span className="h-2 w-2 rounded-full bg-plate-green" aria-hidden="true" /> Answers from your plan and the gym’s food database
            </p>
          </div>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6" aria-live="polite" tabIndex={0} role="log" aria-label="Conversation">
          {messages.length === 0 && (
            <div className="space-y-3">
              <div className="flex items-end gap-2">
                <Face />
                <div className="max-w-[85%] rounded-[20px] rounded-bl-[6px] bg-brand-soft px-4 py-3 sm:max-w-[70%]">
                  <p className="text-[15px] leading-relaxed">Hi! Ask me what to eat. I only use your plan, today’s meals and the food database. For anything medical, ask your coach or a doctor.</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pl-10">
                {STARTERS.map((s) => (
                  <button key={s} type="button" className="rounded-full bg-chalk-2 px-3.5 py-2 text-[14px] font-semibold text-ink transition-colors hover:bg-brand-soft" onClick={() => send(s)}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m) => (
            <div key={m._id} className={`bubble-in flex items-end gap-2 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {m.role !== 'user' && <Face />}
              <div className={`max-w-[85%] sm:max-w-[70%] ${m.role === 'user' ? 'rounded-[20px] rounded-br-[6px] bg-brand px-4 py-2.5 text-white' : 'rounded-[20px] rounded-bl-[6px] bg-brand-soft px-4 py-3'}`}>
                <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{m.text}</p>
                {m.role === 'assistant' && <FoodChips foods={m.foods} />}
                <p className={`mt-1 text-[11.5px] ${m.role === 'user' ? 'text-white/80' : 'text-steel'}`}>{timeAgo(m.createdAt)}</p>
              </div>
            </div>
          ))}
          {busy && (
            <div className="flex items-end gap-2">
              <Face />
              <div className="flex items-center gap-1 rounded-[20px] rounded-bl-[6px] bg-brand-soft px-4 py-4" role="status" aria-label="Gymly is checking your plan">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="typing-dot h-2 w-2 rounded-full bg-brand" style={{ animationDelay: `${i * 160}ms` }} />
                ))}
              </div>
            </div>
          )}
          <div ref={end} />
        </div>
        {error && <div className="px-4 pb-2"><ErrorNote message={error} /></div>}
        <form
          className="flex gap-2 border-t border-chalk-2 p-3 sm:p-4"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <label htmlFor="chat-input" className="sr-only">Message</label>
          <input id="chat-input" className="field flex-1 rounded-full" maxLength={500} value={text} onChange={(e) => setText(e.target.value)} placeholder="Message Gymly" autoComplete="off" />
          <button type="submit" className="btn-primary h-12 w-12 shrink-0 p-0" disabled={busy || !text.trim()} aria-label="Send">
            <SendHorizontal className="h-5 w-5" />
          </button>
        </form>
      </div>
    </div>
  );
}
