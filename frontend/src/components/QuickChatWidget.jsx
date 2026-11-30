import React, { useState } from 'react';
import { Bot, Send, ShieldAlert, ArrowRight, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../api/client';

const QUICK_PROMPTS = [
  'Pay my electricity bill of $142.80',
  'Book a dentist checkup tomorrow at 11am',
  'Add milk, eggs, avocados, coffee to grocery list',
];

export default function QuickChatWidget({ onActionComplete }) {
  const navigate = useNavigate();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Hi! Give me any life admin instruction — bills, bookings, travel, groceries, or tasks. Irreversible actions always wait for your approval.',
    },
  ]);

  const sendPrompt = async (textToSend) => {
    const prompt = (textToSend ?? input).trim();
    if (!prompt || loading) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', text: prompt }]);
    setLoading(true);
    try {
      const res = await apiFetch('/assistant/chat', {
        method: 'POST',
        body: JSON.stringify({ instruction: prompt }),
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.reply,
          requiresApproval: res.requires_approval,
          approval: res.approval_request,
        },
      ]);
      if (onActionComplete) onActionComplete();
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'assistant', text: `Error: ${err.message}` }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="lw-card p-5 flex flex-col h-full">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-brand-500 to-cyan-500 text-white flex items-center justify-center">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">AI Assistant Quick Chat</h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Natural language life automation</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('/assistant')}
          className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline flex items-center gap-1"
        >
          Full View <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto max-h-56 pr-1 mb-3">
        {messages.map((m, idx) => (
          <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                m.role === 'user'
                  ? 'bg-brand-600 text-white rounded-br-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-bl-sm'
              }`}
            >
              <p>{m.text.replace(/\*\*/g, '')}</p>
              {m.requiresApproval && m.approval && (
                <button
                  type="button"
                  onClick={() => navigate('/approvals')}
                  className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold hover:bg-amber-500/25 transition"
                >
                  <ShieldAlert className="w-3.5 h-3.5" /> Review in Approval Center
                </button>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 animate-spin text-brand-500" /> Analyzing instruction...
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5 mb-2.5">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => sendPrompt(q)}
            className="text-[11px] px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-brand-50 dark:hover:bg-brand-500/20 text-slate-600 dark:text-slate-300 transition truncate max-w-full"
          >
            {q}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendPrompt();
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask LIFEWISE AI..."
          className="lw-input py-2 text-xs"
        />
        <button type="submit" disabled={loading || !input.trim()} className="lw-btn-primary px-3 py-2">
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
