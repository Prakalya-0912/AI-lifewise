import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const DOT_COLORS = {
  bill: 'bg-indigo-500',
  subscription: 'bg-cyan-500',
  booking: 'bg-amber-500',
  task: 'bg-emerald-500',
  travel: 'bg-violet-500',
};

export default function CalendarWidget({ events = [] }) {
  const navigate = useNavigate();
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState(() => new Date().toISOString().slice(0, 10));

  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  const eventsByDate = useMemo(() => {
    const map = {};
    for (const ev of events) {
      const d = (ev.date || '').slice(0, 10);
      if (!map[d]) map[d] = [];
      map[d].push(ev);
    }
    return map;
  }, [events]);

  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthLabel = cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const cells = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ day: d, iso });
  }

  const selectedEvents = eventsByDate[selectedDay] || [];

  return (
    <div className="lw-card p-5 flex flex-col h-full">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <CalendarIcon className="w-4 h-4 text-brand-500" />
          <h3 className="font-bold text-slate-900 dark:text-white text-sm">Calendar View</h3>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 px-1.5">{monthLabel}</span>
          <button
            type="button"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-400 mb-1.5">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 text-xs">
        {cells.map((cell, idx) => {
          if (!cell) return <div key={`empty-${idx}`} className="h-8" />;
          const dayEvents = eventsByDate[cell.iso] || [];
          const isSelected = selectedDay === cell.iso;
          const isToday = cell.iso === new Date().toISOString().slice(0, 10);
          return (
            <button
              key={cell.iso}
              type="button"
              onClick={() => setSelectedDay(cell.iso)}
              className={`h-8 rounded-lg flex flex-col items-center justify-center relative transition ${
                isSelected
                  ? 'bg-brand-600 text-white font-bold shadow-sm'
                  : isToday
                  ? 'bg-brand-50 dark:bg-brand-500/20 text-brand-700 dark:text-brand-300 font-semibold'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              <span>{cell.day}</span>
              {dayEvents.length > 0 && (
                <div className="flex gap-0.5 mt-0.5">
                  {dayEvents.slice(0, 3).map((ev, i) => (
                    <span
                      key={i}
                      className={`w-1 h-1 rounded-full ${isSelected ? 'bg-white' : DOT_COLORS[ev.type] || 'bg-slate-400'}`}
                    />
                  ))}
                </div>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 flex-1">
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Events on {selectedDay}</p>
        {selectedEvents.length === 0 ? (
          <p className="text-xs text-slate-400">No scheduled deadlines on this date.</p>
        ) : (
          <div className="space-y-1.5 max-h-28 overflow-y-auto">
            {selectedEvents.map((ev, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => navigate(ev.link || '/dashboard')}
                className="w-full text-left flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs transition"
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${DOT_COLORS[ev.type] || 'bg-slate-400'}`} />
                <span className="truncate text-slate-700 dark:text-slate-200 font-medium">{ev.title}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
