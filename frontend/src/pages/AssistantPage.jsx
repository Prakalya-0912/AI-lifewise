import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import {
  Bot,
  CheckCircle2,
  Clock,
  Plus,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '../api/client';
import StatusBadge from '../components/StatusBadge';

const SAMPLE_INSTRUCTIONS = [
  'Pay my electricity bill of $142.80',
  'Plan a 4 day trip to Tokyo with $2200 budget',
  'Book a car maintenance service next week at 2pm',
  'Add organic milk, avocados, sourdough bread, and coffee to my grocery list',
  'Cancel my unused StreamBox subscription',
  'Give me a summary of my pending tasks and bills',
];

export default function AssistantPage() {
  const navigate = useNavigate();
  const outlet = useOutletContext();
  const [instruction, setInstruction] = useState('');
  const [loading, setLoading] = useState(false);
  const [tasks, setTasks] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Hello! I am LIFEWISE AI. Describe any task, bill, subscription, booking, travel plan, or grocery request in plain English. I will analyze it, prepare the action plan, and route sensitive actions to the Human Approval Center.',
    },
  ]);

  const loadTasksAndRecs = useCallback(async () => {
    try {
      const [tList, recRes] = await Promise.all([
        apiFetch('/tasks'),
        apiFetch('/assistant/recommendations'),
      ]);
      setTasks(tList);
      setRecommendations(recRes.recommendations || []);
      if (outlet?.refreshBadges) outlet.refreshBadges();
    } catch {
      // ignore
    }
  }, [outlet]);

  useEffect(() => {
    loadTasksAndRecs();
  }, [loadTasksAndRecs]);

  const sendInstruction = async (textOverride) => {
    const text = (textOverride ?? instruction).trim();
    if (!text || loading) return;
    setInstruction('');
    setMessages((prev) => [...prev, { role: 'user', text }]);
    setLoading(true);
    try {
      const res = await apiFetch('/assistant/chat', {
        method: 'POST',
        body: JSON.stringify({ instruction: text }),
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.reply,
          category: res.category,
          actionPlan: res.action_plan,
          workflowSteps: res.workflow_steps,
          requiresApproval: res.requires_approval,
          approval: res.approval_request,
          usedLlm: res.used_llm,
        },
      ]);
      loadTasksAndRecs();
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'assistant', text: `Error: ${err.message}` }]);
    } finally {
      setLoading(false);
    }
  };

  const toggleTask = async (task) => {
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    await apiFetch(`/tasks/${task.id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: nextStatus }),
    });
    loadTasksAndRecs();
  };

  const addQuickTask = async (e) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    await apiFetch('/tasks', {
      method: 'POST',
      body: JSON.stringify({ title: newTaskTitle.trim(), category: 'general', priority: 'medium' }),
    });
    setNewTaskTitle('');
    loadTasksAndRecs();
  };

  const deleteTask = async (id) => {
    await apiFetch(`/tasks/${id}`, { method: 'DELETE' });
    loadTasksAndRecs();
  };

  const pendingTasks = tasks.filter((t) => t.status !== 'completed');
  const completedTasks = tasks.filter((t) => t.status === 'completed');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          AI Personal Assistant & Task Orchestrator
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Natural language execution with 11-step transparent reasoning and human approval gating.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chatbot Column */}
        <div className="lw-card p-5 lg:col-span-2 flex flex-col min-h-[560px]">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-600 to-cyan-500 text-white flex items-center justify-center">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-bold text-sm text-slate-900 dark:text-white">LIFEWISE Agent Console</h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">LLM + Rule-based Deterministic Fallback</p>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto py-4 space-y-4 max-h-[420px] pr-1">
            {messages.map((m, idx) => (
              <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[90%] rounded-2xl p-4 text-sm ${
                    m.role === 'user'
                      ? 'bg-brand-600 text-white rounded-br-sm'
                      : 'bg-slate-100 dark:bg-slate-800/90 text-slate-800 dark:text-slate-100 rounded-bl-sm'
                  }`}
                >
                  <p className="leading-relaxed">{m.text.replace(/\*\*/g, '')}</p>

                  {m.actionPlan && m.actionPlan.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-slate-200/70 dark:border-slate-700/70">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                        Action Plan ({m.category})
                      </p>
                      <ul className="space-y-1 text-xs">
                        {m.actionPlan.map((step, i) => (
                          <li key={i} className="flex items-center gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                            <span>{step}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {m.workflowSteps && (
                    <details className="mt-2.5 text-xs">
                      <summary className="cursor-pointer font-semibold text-brand-600 dark:text-brand-400">
                        View 11-Step Agent Workflow Trace
                      </summary>
                      <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1">
                        {m.workflowSteps.map((ws) => (
                          <div key={ws.step} className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                            <span className="font-bold text-brand-600">#{ws.step}</span>
                            <span className="truncate">{ws.label}</span>
                            <span className="ml-auto text-[10px] uppercase font-semibold text-slate-400">{ws.status}</span>
                          </div>
                        ))}
                      </div>
                    </details>
                  )}

                  {m.requiresApproval && m.approval && (
                    <div className="mt-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 flex items-center justify-between gap-3">
                      <div className="text-xs">
                        <p className="font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                          <ShieldAlert className="w-4 h-4" /> Approval Required: {m.approval.title}
                        </p>
                        <p className="text-amber-700/80 dark:text-amber-200/80 mt-0.5">{m.approval.consequences}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate('/approvals')}
                        className="shrink-0 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition"
                      >
                        Approve / Review
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Sparkles className="w-4 h-4 animate-spin text-brand-500" /> Running AI workflow...
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_INSTRUCTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => sendInstruction(s)}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-brand-50 dark:hover:bg-brand-500/20 text-slate-600 dark:text-slate-300 transition"
                >
                  {s}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendInstruction();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder="Type an instruction, e.g. 'Pay my internet bill of $79.99' or 'Plan a 3 day trip to Paris'..."
                className="lw-input"
              />
              <button type="submit" disabled={loading || !instruction.trim()} className="lw-btn-primary px-5">
                <Send className="w-4 h-4" /> Send
              </button>
            </form>
          </div>
        </div>

        {/* Recommendations & Tasks Column */}
        <div className="space-y-6">
          <div className="lw-card p-5">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-3 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-brand-500" /> AI Recommendations
            </h3>
            {recommendations.length === 0 ? (
              <p className="text-xs text-slate-400">Everything looks balanced right now.</p>
            ) : (
              <div className="space-y-2.5">
                {recommendations.map((r, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => navigate(r.action_link)}
                    className="w-full text-left p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100">{r.title}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{r.message}</p>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lw-card p-5">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-3">Task Manager</h3>
            <form onSubmit={addQuickTask} className="flex gap-2 mb-4">
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Add manual task..."
                className="lw-input py-2 text-xs"
              />
              <button type="submit" className="lw-btn-primary px-3 py-2">
                <Plus className="w-4 h-4" />
              </button>
            </form>

            <p className="text-[11px] font-bold uppercase text-slate-400 mb-2">
              Pending Tasks ({pendingTasks.length})
            </p>
            <div className="space-y-2 max-h-48 overflow-y-auto mb-4">
              {pendingTasks.map((t) => (
                <div key={t.id} className="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <button type="button" onClick={() => toggleTask(t)} className="text-left flex items-start gap-2 min-w-0">
                    <Clock className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">{t.title}</p>
                      <div className="flex items-center gap-1.5 mt-1">
                        <StatusBadge status={t.priority} />
                        {t.due_date && <span className="text-[10px] text-slate-400">{t.due_date}</span>}
                      </div>
                    </div>
                  </button>
                  <button type="button" onClick={() => deleteTask(t.id)} className="text-slate-400 hover:text-rose-500 p-1">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <p className="text-[11px] font-bold uppercase text-slate-400 mb-2">
              Completed Tasks ({completedTasks.length})
            </p>
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {completedTasks.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-2 p-2 rounded-xl bg-emerald-50/50 dark:bg-emerald-500/10">
                  <button type="button" onClick={() => toggleTask(t)} className="flex items-center gap-2 text-left min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span className="text-xs line-through text-slate-500 truncate">{t.title}</span>
                  </button>
                  <button type="button" onClick={() => deleteTask(t.id)} className="text-slate-400 hover:text-rose-500 p-1">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
