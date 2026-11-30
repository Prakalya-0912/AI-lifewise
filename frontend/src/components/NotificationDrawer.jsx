import React from 'react';
import { Bell, CheckCheck, AlertTriangle, ShieldAlert, Info, CheckCircle2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../api/client';

const TYPE_ICONS = {
  approval: ShieldAlert,
  alert: AlertTriangle,
  reminder: Bell,
  success: CheckCircle2,
  info: Info,
};

const TYPE_STYLES = {
  approval: 'text-amber-500 bg-amber-500/10',
  alert: 'text-rose-500 bg-rose-500/10',
  reminder: 'text-sky-500 bg-sky-500/10',
  success: 'text-emerald-500 bg-emerald-500/10',
  info: 'text-indigo-500 bg-indigo-500/10',
};

export default function NotificationDrawer({ notifications = [], onRefresh }) {
  const navigate = useNavigate();

  const markRead = async (id, link) => {
    try {
      await apiFetch(`/notifications/${id}/read`, { method: 'POST' });
      if (onRefresh) onRefresh();
      if (link) navigate(link);
    } catch {
      // ignore
    }
  };

  const markAllRead = async () => {
    try {
      await apiFetch('/notifications/read-all', { method: 'POST' });
      if (onRefresh) onRefresh();
    } catch {
      // ignore
    }
  };

  return (
    <div className="lw-card p-5 flex flex-col h-full">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-brand-500" />
          <h3 className="font-bold text-slate-900 dark:text-white text-sm">Notifications Panel</h3>
        </div>
        {notifications.length > 0 && (
          <button
            type="button"
            onClick={markAllRead}
            className="text-xs text-slate-500 hover:text-brand-600 dark:hover:text-brand-400 flex items-center gap-1 font-medium"
          >
            <CheckCheck className="w-3.5 h-3.5" /> Mark all read
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-6 text-center text-slate-400 text-xs">
          <Bell className="w-7 h-7 mb-2 opacity-40" />
          You are all caught up! No unread alerts.
        </div>
      ) : (
        <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
          {notifications.map((n) => {
            const Icon = TYPE_ICONS[n.type] || Info;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => markRead(n.id, n.link)}
                className="w-full text-left flex items-start gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <div className={`p-2 rounded-lg shrink-0 ${TYPE_STYLES[n.type] || TYPE_STYLES.info}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">{n.title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">{n.message}</p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
