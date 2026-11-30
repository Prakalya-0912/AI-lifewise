import React from 'react';

export default function StatCard({ title, value, subtitle, icon: Icon, accent = 'indigo', onClick }) {
  const accents = {
    indigo: 'from-indigo-500 to-brand-600 shadow-indigo-500/20',
    amber: 'from-amber-500 to-orange-500 shadow-amber-500/20',
    emerald: 'from-emerald-500 to-teal-600 shadow-emerald-500/20',
    cyan: 'from-cyan-500 to-sky-600 shadow-cyan-500/20',
    rose: 'from-rose-500 to-pink-600 shadow-rose-500/20',
    violet: 'from-violet-500 to-purple-600 shadow-violet-500/20',
  };

  return (
    <div
      onClick={onClick}
      className={`lw-card p-5 flex items-start justify-between gap-4 ${onClick ? 'cursor-pointer hover:-translate-y-0.5 hover:border-brand-400/60' : ''}`}
    >
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">{title}</p>
        <p className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white truncate">{value}</p>
        {subtitle && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">{subtitle}</p>}
      </div>
      {Icon && (
        <div className={`shrink-0 w-11 h-11 rounded-xl bg-gradient-to-br ${accents[accent] || accents.indigo} text-white flex items-center justify-center shadow-lg`}>
          <Icon className="w-5 h-5" />
        </div>
      )}
    </div>
  );
}
