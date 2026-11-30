import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { Plus, RefreshCw, Repeat, ShieldAlert, Sparkles, Trash2 } from 'lucide-react';
import { apiFetch } from '../api/client';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';

export default function SubscriptionsPage() {
  const navigate = useNavigate();
  const outlet = useOutletContext();
  const [subs, setSubs] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [form, setForm] = useState({
    name: '',
    provider: '',
    category: 'ott',
    cost: '',
    billing_cycle: 'monthly',
    renewal_date: new Date().toISOString().slice(0, 10),
    usage_score: 75,
  });

  const loadSubs = useCallback(async () => {
    const data = await apiFetch('/subscriptions');
    setSubs(data);
    if (outlet?.refreshBadges) outlet.refreshBadges();
  }, [outlet]);

  useEffect(() => {
    loadSubs();
  }, [loadSubs]);

  const handleCreate = async (e) => {
    e.preventDefault();
    await apiFetch('/subscriptions', {
      method: 'POST',
      body: JSON.stringify({ ...form, cost: Number(form.cost), usage_score: Number(form.usage_score) }),
    });
    setModalOpen(false);
    setForm({ name: '', provider: '', category: 'ott', cost: '', billing_cycle: 'monthly', renewal_date: new Date().toISOString().slice(0, 10), usage_score: 75 });
    loadSubs();
  };

  const runAudit = async () => {
    const res = await apiFetch('/subscriptions/audit', { method: 'POST' });
    setFeedback(`Audited ${res.audited} subscriptions: found ${res.flagged.length} unused/duplicate item(s) and sent ${res.reminders_sent} renewal alert(s).`);
    loadSubs();
  };

  const prepareAction = async (id, kind) => {
    const res = await apiFetch(`/subscriptions/${id}/prepare-${kind}`, { method: 'POST' });
    setFeedback(res.message);
    loadSubs();
  };

  const removeSub = async (id) => {
    await apiFetch(`/subscriptions/${id}`, { method: 'DELETE' });
    loadSubs();
  };

  const activeSpend = subs
    .filter((s) => s.status !== 'cancelled')
    .reduce((sum, s) => sum + s.cost / (s.billing_cycle === 'yearly' ? 12 : s.billing_cycle === 'quarterly' ? 3 : 1), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Subscription & Renewal Tracker</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Estimated monthly commitment: <span className="font-bold text-brand-600 dark:text-brand-400">${activeSpend.toFixed(2)}/mo</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={runAudit} className="lw-btn-secondary">
            <Sparkles className="w-4 h-4 text-brand-500" /> AI Duplicate & Usage Audit
          </button>
          <button type="button" onClick={() => setModalOpen(true)} className="lw-btn-primary">
            <Plus className="w-4 h-4" /> Add Subscription
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-brand-50 dark:bg-brand-500/15 border border-brand-200 dark:border-brand-500/30 text-xs font-semibold text-brand-700 dark:text-brand-300 flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => navigate('/approvals')} className="underline">
            Approval Center →
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {subs.map((s) => (
          <div key={s.id} className="lw-card p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
                    <Repeat className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white text-sm">{s.name}</h3>
                    <p className="text-xs text-slate-500">{s.provider} · <span className="uppercase">{s.category}</span></p>
                  </div>
                </div>
                <StatusBadge status={s.status} />
              </div>

              <div className="mt-4 flex items-baseline justify-between">
                <div>
                  <span className="text-2xl font-extrabold text-slate-900 dark:text-white">${s.cost.toFixed(2)}</span>
                  <span className="text-xs text-slate-400"> / {s.billing_cycle}</span>
                </div>
                <span className="text-xs text-slate-500">Renews {s.renewal_date}</span>
              </div>

              <div className="mt-3">
                <div className="flex justify-between text-[11px] font-semibold mb-1">
                  <span className="text-slate-500">Usage Score</span>
                  <span className={s.usage_score < 35 ? 'text-rose-500' : 'text-emerald-600'}>{s.usage_score}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${s.usage_score < 35 ? 'bg-rose-500' : s.usage_score < 65 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                    style={{ width: `${s.usage_score}%` }}
                  />
                </div>
              </div>
              {s.notes && <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">{s.notes}</p>}
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="flex gap-2">
                {s.status !== 'cancelled' && (
                  <>
                    <button
                      type="button"
                      onClick={() => prepareAction(s.id, 'renewal')}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-brand-50 text-xs font-semibold flex items-center gap-1"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Renew
                    </button>
                    <button
                      type="button"
                      onClick={() => prepareAction(s.id, 'cancellation')}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-1"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" /> Cancel
                    </button>
                  </>
                )}
              </div>
              <button type="button" onClick={() => removeSub(s.id)} className="p-1.5 text-slate-400 hover:text-rose-500">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Subscription">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Service Name</label>
              <input required className="lw-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Netflix Ultra HD" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Provider</label>
              <input required className="lw-input" value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })} placeholder="Netflix Inc." />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Category</label>
              <select className="lw-input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option value="ott">OTT</option>
                <option value="membership">Membership</option>
                <option value="insurance">Insurance</option>
                <option value="software">Software</option>
                <option value="fitness">Fitness</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Cost ($)</label>
              <input required type="number" step="0.01" min="0.01" className="lw-input" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Cycle</label>
              <select className="lw-input" value={form.billing_cycle} onChange={(e) => setForm({ ...form, billing_cycle: e.target.value })}>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Renewal Date</label>
              <input required type="date" className="lw-input" value={form.renewal_date} onChange={(e) => setForm({ ...form, renewal_date: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Usage Score (0-100)</label>
              <input type="number" min="0" max="100" className="lw-input" value={form.usage_score} onChange={(e) => setForm({ ...form, usage_score: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="lw-btn-secondary">Cancel</button>
            <button type="submit" className="lw-btn-primary">Save Subscription</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
