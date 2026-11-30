import React, { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { CheckCircle2, Edit3, ShieldAlert, ShieldCheck, XCircle } from 'lucide-react';
import { apiFetch } from '../api/client';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';

export default function ApprovalsPage() {
  const outlet = useOutletContext();
  const [approvals, setApprovals] = useState([]);
  const [tab, setTab] = useState('pending');
  const [editing, setEditing] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCost, setEditCost] = useState('0');
  const [editPayloadJson, setEditPayloadJson] = useState('{}');
  const [notesMap, setNotesMap] = useState({});
  const [feedback, setFeedback] = useState('');

  const loadApprovals = useCallback(async () => {
    const data = await apiFetch('/approvals');
    setApprovals(data);
    if (outlet?.refreshBadges) outlet.refreshBadges();
  }, [outlet]);

  useEffect(() => {
    loadApprovals();
  }, [loadApprovals]);

  const handleDecision = async (id, decision) => {
    const reviewer_notes = notesMap[id] || '';
    await apiFetch(`/approvals/${id}/${decision}`, {
      method: 'POST',
      body: JSON.stringify({ reviewer_notes }),
    });
    setFeedback(
      decision === 'approve'
        ? 'Action explicitly approved, executed, and logged to Activity History.'
        : 'Action rejected safely. No irreversible changes were made.'
    );
    loadApprovals();
  };

  const openEdit = (req) => {
    setEditing(req);
    setEditTitle(req.title);
    setEditCost(String(req.estimated_cost));
    setEditPayloadJson(JSON.stringify(req.proposed_payload || {}, null, 2));
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    try {
      const parsed = JSON.parse(editPayloadJson);
      await apiFetch(`/approvals/${editing.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: editTitle,
          estimated_cost: Number(editCost),
          proposed_payload: parsed,
        }),
      });
      setEditing(null);
      setFeedback('Updated proposed action parameters. You can now review and approve.');
      loadApprovals();
    } catch (err) {
      alert(`Invalid JSON payload: ${err.message}`);
    }
  };

  const filtered = tab === 'all' ? approvals : approvals.filter((a) => a.status === tab);
  const pendingCount = approvals.filter((a) => a.status === 'pending').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5">
            <ShieldCheck className="w-7 h-7 text-brand-600" /> Human Approval Center
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Safety gate for all irreversible actions: review costs, inspect consequences, edit payloads, and explicitly approve or reject.
          </p>
        </div>
        <div className="px-4 py-2 rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs font-bold">
          {pendingCount} Action(s) Awaiting Human Sign-Off
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          {feedback}
        </div>
      )}

      <div className="flex gap-2">
        {[
          { key: 'pending', label: `Waiting Approval (${pendingCount})` },
          { key: 'approved', label: 'Approved History' },
          { key: 'rejected', label: 'Rejected History' },
          { key: 'all', label: 'All Requests' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
              tab === t.key
                ? 'bg-brand-600 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="lw-card p-10 text-center text-sm text-slate-400">
            No approval requests in this view.
          </div>
        ) : (
          filtered.map((req) => (
            <div key={req.id} className="lw-card p-6 space-y-4 border-l-4 border-l-amber-500">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-bold uppercase text-slate-600 dark:text-slate-300">
                      {req.action_type.replace(/_/g, ' ')}
                    </span>
                    <StatusBadge status={req.status} />
                    <span className="text-xs text-slate-400">{new Date(req.created_at).toLocaleString()}</span>
                  </div>
                  <h3 className="text-lg font-extrabold text-slate-900 dark:text-white mt-2">{req.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{req.description}</p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-semibold uppercase text-slate-400">Estimated Cost</p>
                  <p className="text-2xl font-extrabold text-slate-900 dark:text-white">${req.estimated_cost.toFixed(2)}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-xl bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200/70 dark:border-rose-500/20">
                  <p className="text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5 mb-1">
                    <ShieldAlert className="w-4 h-4" /> Consequences of Execution
                  </p>
                  <p className="text-xs text-rose-900/80 dark:text-rose-200/80 leading-relaxed">{req.consequences}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700">
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">AI Reasoning & Proposed Payload</p>
                  {req.ai_reasoning && <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">{req.ai_reasoning}</p>}
                  <pre className="text-[11px] font-mono text-slate-600 dark:text-slate-300 overflow-x-auto">
                    {JSON.stringify(req.proposed_payload || {}, null, 2)}
                  </pre>
                </div>
              </div>

              {req.status === 'pending' ? (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <input
                    type="text"
                    placeholder="Optional reviewer note..."
                    value={notesMap[req.id] || ''}
                    onChange={(e) => setNotesMap({ ...notesMap, [req.id]: e.target.value })}
                    className="lw-input max-w-sm py-2 text-xs"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => openEdit(req)} className="lw-btn-secondary py-2 text-xs">
                      <Edit3 className="w-3.5 h-3.5" /> Edit Proposed Action
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecision(req.id, 'reject')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/15 dark:hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 text-xs font-bold transition"
                    >
                      <XCircle className="w-4 h-4" /> Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecision(req.id, 'approve')}
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm transition"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Approve & Execute
                    </button>
                  </div>
                </div>
              ) : (
                <div className="pt-2 text-xs text-slate-500">
                  Reviewed at: {req.reviewed_at ? new Date(req.reviewed_at).toLocaleString() : '—'}
                  {req.reviewer_notes && ` · Notes: "${req.reviewer_notes}"`}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit Proposed Action">
        <form onSubmit={saveEdit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Action Title</label>
            <input className="lw-input" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} required />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Estimated Cost ($)</label>
            <input type="number" step="0.01" min="0" className="lw-input" value={editCost} onChange={(e) => setEditCost(e.target.value)} required />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Proposed Payload (JSON)</label>
            <textarea rows={6} className="lw-input font-mono text-xs" value={editPayloadJson} onChange={(e) => setEditPayloadJson(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(null)} className="lw-btn-secondary">Cancel</button>
            <button type="submit" className="lw-btn-primary">Save Proposed Edits</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
