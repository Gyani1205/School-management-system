import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { PageHeader } from '../components/ui.jsx';

const SUGGESTIONS = [
  'How much fee was collected in the last 2 weeks?',
  'Total fees collected in the last 3 months',
  'How much fee is still due per section?',
  'Which students have not paid anything yet?',
  'Fee collected this month vs last month',
  'What was the attendance percentage last week?',
  'Which section had the lowest attendance in the last 7 days?',
  'How many students were absent yesterday?',
  'Attendance percentage for Section A in December',
];

const load = (key) => {
  try { return JSON.parse(sessionStorage.getItem(key)) || []; } catch { return []; }
};

export default function Chat() {
  const { user } = useAuth();
  const storageKey = `chat:${user.id}`;
  const [messages, setMessages] = useState(() => load(storageKey));
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef(null);

  useEffect(() => {
    sessionStorage.setItem(storageKey, JSON.stringify(messages));
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [messages, busy, storageKey]);

  const send = async (question) => {
    const message = question.trim();
    if (!message || busy) return;
    const pending = messages.at(-1)?.pending || undefined;
    setMessages((list) => [...list, { role: 'user', text: message }]);
    setText('');
    setBusy(true);
    try {
      const { data } = await api.post('/chat', { message, pending });
      setMessages((list) => [...list, { role: 'assistant', ...data }]);
    } catch (error) {
      setMessages((list) => [...list, { role: 'assistant', type: 'error', text: errorMessage(error), breakdown: [] }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Ask the register" subtitle="Questions about attendance and fees, answered from the report APIs.">
        <button className="btn-quiet" disabled={!messages.length || busy} onClick={() => setMessages([])}>Clear chat</button>
      </PageHeader>
      <div className="card flex h-[calc(100dvh-13rem)] min-h-96 flex-col">
        <div className="flex-1 space-y-4 overflow-y-auto p-4" role="log" aria-live="polite">
          {!messages.length && <p className="text-sm text-slate-500">Choose a question below or type your own.</p>}
          {messages.map((m, i) => (
            <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
              <div className={`max-w-[90%] rounded-lg px-4 py-3 text-sm sm:max-w-[75%] ${m.role === 'user' ? 'bg-blue text-white' : m.type === 'error' ? 'bg-red-50 text-red-800' : 'bg-paper'}`}>
                <p className={m.type === 'answer' ? 'font-semibold' : ''}>{m.text}</p>
                {m.breakdown?.length > 0 && (
                  <ul className="mt-2 list-disc space-y-0.5 pl-5">{m.breakdown.map((line, n) => <li key={n}>{line}</li>)}</ul>
                )}
                {m.total && <p className="mt-2 font-semibold">{m.total}</p>}
                {m.link && (
                  <p className="mt-3 border-t border-rule pt-2">
                    <Link className="link" to={m.link.url}>{m.link.label}</Link>
                    <span className="mt-1 block text-xs break-all text-slate-500">{window.location.origin + m.link.url}</span>
                  </p>
                )}
                {m.apiCalls?.length > 0 && (
                  <details className="mt-2 text-xs text-slate-500">
                    <summary className="cursor-pointer">Where this came from</summary>
                    {m.apiCalls.map((call) => <code key={call} className="mt-1 block break-all">{call}</code>)}
                  </details>
                )}
              </div>
            </div>
          ))}
          {busy && <p className="text-sm text-slate-500" role="status">Fetching the report…</p>}
          <div ref={end} />
        </div>
        <div className="border-t border-rule p-3">
          <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
            {SUGGESTIONS.map((s) => <button key={s} className="btn-quiet shrink-0 !py-1 text-xs" disabled={busy} onClick={() => send(s)}>{s}</button>)}
          </div>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send(text); }}>
            <input className="input" aria-label="Your question" placeholder="For example: fees collected from 1 to 10 December" maxLength={500} value={text} onChange={(e) => setText(e.target.value)} />
            <button className="btn" disabled={busy || !text.trim()}>Send</button>
          </form>
        </div>
      </div>
    </>
  );
}
