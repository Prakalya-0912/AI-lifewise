import React, { useCallback, useEffect, useState } from 'react';
import { Bot, History, Shield, User } from 'lucide-react';
import { apiFetch } from '../api/client';

export default function ActivityPage() {
  const [logs, setLogs] = useState([]);
  const [moduleFilter, setModuleFilter] = useState('');
  const [actorFilter, setActorFilter] = useState('');

  const loadLogs = useCallback(async () => {
    const params = new URLSearchParams();
    if (moduleFilter) params.set('module', moduleFilter);
    if (actorFilter) params.set('actor', actorFilter);
    const data = await apiFetch(`/activity?${params.toString()}`);
    setLogs(data);
  }, [moduleFilter, actorFilter]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <History className="w-6 h-6 text-brand-500" /> Activity & Audit History
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Immutable audit log of every AI preparation, human approval, rejection, and executed action.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <select className="lw-input w-40 py-2 text-xs" value={moduleFilter} onChange={(e) => setModuleFilter(e.target.value)}>
            <option value="">All Modules</option>
            <option value="ai_assistant">AI Assistant</option>
            <option value="approvals">Approvals</option>
            <option value="bills">Bills</option>
            <option value="subscriptions">Subscriptions</option>
            <option value="forms">Forms & OCR</option>
            <option value="bookings">Bookings</option>
            <option value="travel">Travel</option>
            <option value="groceries">Groceries</option>
          </select>
          <select className="lw-input w-36 py-2 text-xs" value={actorFilter} onChange={(e) => setActorFilter(e.target.value)}>
            <option value="">All Actors</option>
            <option value="user">User</option>
            <option value="ai_agent">AI Agent</option>
            <option value="system">System</option>
          </select>
        </div>
      </div>

      <div className="lw-card divide-y divide-slate-100 dark:divide-slate-800">
        {logs.map((log) => {
          const Icon = log.actor === 'ai_agent' ? Bot : log.actor === 'system' ? Shield : User;
          return (
            <div key={log.id} className="p-4 flex items-start gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  log.actor === 'ai_agent'
                    ? 'bg-cyan-50 dark:bg-cyan-500/15 text-cyan-600 dark:text-cyan-400'
                    : 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-brand-600 dark:text-brand-400">
                    {log.module} · {log.action.replace(/_/g, ' ')}
                  </span>
                  <span className="text-xs text-slate-400">{new Date(log.created_at).toLocaleString()}</span>
                </div>
                <p className="text-sm text-slate-800 dark:text-slate-100 mt-1">{log.details}</p>
              </div>
            </div>
          );
        })}
        {logs.length === 0 && (
          <div className="p-10 text-center text-sm text-slate-400">No activity records match the selected filters.</div>
        )}
      </div>
    </div>
  );
}
