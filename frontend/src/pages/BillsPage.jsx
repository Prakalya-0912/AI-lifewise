import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { Bell, Plus, Receipt, ShieldAlert, Trash2 } from 'lucide-react';
import { apiFetch } from '../api/client';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';

export default function BillsPage() {
  const navigate = useNavigate();
  const outlet = useOutletContext();
  const [bills, setBills] = useState([]);
  const [filter, setFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [form, setForm] = useState({
    title: '',
    provider: '',
    category: 'electricity',
    amount: '',
    due_date: new Date().toISOString().slice(0, 10),
    account_number: '',
  });

  const loadBills = useCallback(async () => {
    const data = await apiFetch('/bills');
    setBills(data);
    if (outlet?.refreshBadges) outlet.refreshBadges();
  }, [outlet]);

  useEffect(() => {
    loadBills();
  }, [loadBills]);

  const handleCreate = async (e) => {
    e.preventDefault();
    await apiFetch('/bills', {
      method: 'POST',
      body: JSON.stringify({ ...form, amount: Number(form.amount) }),
    });
    setModalOpen(false);
    setForm({ title: '', provider: '', category: 'electricity', amount: '', due_date: new Date().toISOString().slice(0, 10), account_number: '' });
    setFeedback('Bill added successfully.');
    loadBills();
  };

  const preparePayment = async (billId) => {
    const res = await apiFetch(`/bills/${billId}/prepare-payment`, { method: 'POST' });
    setFeedback(res.message);
    loadBills();
  };

  const scanReminders = async () => {
    const res = await apiFetch('/bills/reminders/scan', { method: 'POST' });
    setFeedback(`Generated ${res.reminders_generated} payment reminder notification(s).`);
    loadBills();
  };

  const removeBill = async (id) => {
    await apiFetch(`/bills/${id}`, { method: 'DELETE' });
    loadBills();
  };

  const filtered = filter === 'all' ? bills : bills.filter((b) => b.status === filter);
  const unpaidTotal = bills.filter((b) => b.status !== 'paid').reduce((sum, b) => sum + b.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Smart Bill Management</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track utilities, overdue alerts, and prepare payments (approval required before execution).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={scanReminders} className="lw-btn-secondary">
            <Bell className="w-4 h-4" /> Generate Reminders
          </button>
          <button type="button" onClick={() => setModalOpen(true)} className="lw-btn-primary">
            <Plus className="w-4 h-4" /> Add Bill
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-brand-50 dark:bg-brand-500/15 border border-brand-200 dark:border-brand-500/30 text-xs font-semibold text-brand-700 dark:text-brand-300 flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => navigate('/approvals')} className="underline">
            Go to Approval Center →
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {['all', 'upcoming', 'overdue', 'pending_approval', 'paid'].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold capitalize transition ${
                filter === tab
                  ? 'bg-brand-600 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {tab.replace('_', ' ')}
            </button>
          ))}
        </div>
        <div className="text-sm font-bold text-slate-700 dark:text-slate-200">
          Total Unpaid: <span className="text-brand-600 dark:text-brand-400">${unpaidTotal.toFixed(2)}</span>
        </div>
      </div>

      <div className="lw-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3.5">Bill</th>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5">Due Date</th>
                <th className="px-5 py-3.5">Amount</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                        <Receipt className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">{b.title}</p>
                        <p className="text-xs text-slate-500">{b.provider} {b.account_number ? `· ${b.account_number}` : ''}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4 capitalize text-slate-600 dark:text-slate-300">{b.category}</td>
                  <td className="px-5 py-4 text-slate-600 dark:text-slate-300">{b.due_date}</td>
                  <td className="px-5 py-4 font-extrabold text-slate-900 dark:text-white">${b.amount.toFixed(2)}</td>
                  <td className="px-5 py-4"><StatusBadge status={b.status} /></td>
                  <td className="px-5 py-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      {(b.status === 'upcoming' || b.status === 'overdue') && (
                        <button
                          type="button"
                          onClick={() => preparePayment(b.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-bold hover:bg-amber-500/25 transition"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" /> Prepare Payment
                        </button>
                      )}
                      {b.status === 'pending_approval' && (
                        <button
                          type="button"
                          onClick={() => navigate('/approvals')}
                          className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
                        >
                          Approve →
                        </button>
                      )}
                      <button type="button" onClick={() => removeBill(b.id)} className="p-1.5 text-slate-400 hover:text-rose-500">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-400">
                    No bills match the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add New Bill">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Bill Title</label>
            <input required className="lw-input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g., Home Electricity Bill" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Provider</label>
              <input required className="lw-input" value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })} placeholder="Metro Power" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Category</label>
              <select className="lw-input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option value="electricity">Electricity</option>
                <option value="water">Water</option>
                <option value="internet">Internet</option>
                <option value="mobile">Mobile</option>
                <option value="gas">Gas</option>
                <option value="rent">Rent</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Amount ($)</label>
              <input required type="number" step="0.01" min="0.01" className="lw-input" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Due Date</label>
              <input required type="date" className="lw-input" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Account Number (optional)</label>
            <input className="lw-input" value={form.account_number} onChange={(e) => setForm({ ...form, account_number: e.target.value })} placeholder="ACC-10293" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="lw-btn-secondary">Cancel</button>
            <button type="submit" className="lw-btn-primary">Save Bill</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
