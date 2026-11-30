import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { BedDouble, Plane, ShieldAlert, Sparkles, Trash2 } from 'lucide-react';
import { apiFetch } from '../api/client';
import StatusBadge from '../components/StatusBadge';

export default function TravelPage() {
  const navigate = useNavigate();
  const outlet = useOutletContext();
  const [plans, setPlans] = useState([]);
  const [selected, setSelected] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    destination: '',
    start_date: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    end_date: new Date(Date.now() + 17 * 86400000).toISOString().slice(0, 10),
    budget: '2000',
    style: 'cultural',
  });

  const loadPlans = useCallback(async () => {
    const data = await apiFetch('/travel');
    setPlans(data);
    if (data.length > 0 && !selected) setSelected(data[0]);
    if (outlet?.refreshBadges) outlet.refreshBadges();
  }, [outlet, selected]);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  const generatePlan = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const created = await apiFetch('/travel/generate', {
        method: 'POST',
        body: JSON.stringify({
          destination: form.destination,
          start_date: form.start_date,
          end_date: form.end_date,
          budget: Number(form.budget),
          preferences: { style: form.style },
        }),
      });
      setSelected(created);
      setFeedback(`Generated day-wise itinerary for ${created.destination}.`);
      loadPlans();
    } catch (err) {
      setFeedback(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const prepareBook = async (id) => {
    const res = await apiFetch(`/travel/${id}/prepare-book`, { method: 'POST' });
    setFeedback(res.message);
    loadPlans();
  };

  const removePlan = async (id) => {
    await apiFetch(`/travel/${id}`, { method: 'DELETE' });
    if (selected?.id === id) setSelected(null);
    loadPlans();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">AI Travel Planner</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Generate day-wise itineraries, compare transport & hotel options, and approve reservations safely.
        </p>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-brand-50 dark:bg-brand-500/15 border border-brand-200 dark:border-brand-500/30 text-xs font-semibold text-brand-700 dark:text-brand-300 flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => navigate('/approvals')} className="underline">
            Approval Center →
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="space-y-6">
          <form onSubmit={generatePlan} className="lw-card p-5 space-y-4">
            <h3 className="font-bold text-sm flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-brand-500" /> Plan New Trip
            </h3>
            <div>
              <label className="block text-xs font-semibold mb-1">Destination</label>
              <input required className="lw-input" value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} placeholder="e.g., Lisbon, Portugal" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Start Date</label>
                <input required type="date" className="lw-input" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">End Date</label>
                <input required type="date" className="lw-input" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Budget ($)</label>
                <input required type="number" min="100" className="lw-input" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Style</label>
                <select className="lw-input" value={form.style} onChange={(e) => setForm({ ...form, style: e.target.value })}>
                  <option value="cultural">Cultural</option>
                  <option value="balanced">Balanced</option>
                  <option value="luxury">Luxury</option>
                  <option value="adventure">Adventure</option>
                </select>
              </div>
            </div>
            <button type="submit" disabled={loading} className="w-full lw-btn-primary">
              <Plane className="w-4 h-4" /> {loading ? 'Generating Itinerary...' : 'Generate AI Itinerary'}
            </button>
          </form>

          <div className="lw-card p-5 space-y-2.5">
            <h3 className="font-bold text-sm">Saved Trips ({plans.length})</h3>
            {plans.map((p) => (
              <div
                key={p.id}
                onClick={() => setSelected(p)}
                className={`p-3 rounded-xl border cursor-pointer flex items-center justify-between transition ${
                  selected?.id === p.id
                    ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-500/10'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">{p.title}</p>
                  <p className="text-[11px] text-slate-500">{p.start_date} → {p.end_date}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={p.status} />
                  <button type="button" onClick={(e) => { e.stopPropagation(); removePlan(p.id); }} className="p-1 text-slate-400 hover:text-rose-500">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-2">
          {!selected ? (
            <div className="lw-card p-10 text-center text-sm text-slate-400">
              Select a trip or generate a new itinerary to inspect day-wise plans and expense estimates.
            </div>
          ) : (
            <div className="lw-card p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">{selected.title}</h2>
                    <StatusBadge status={selected.status} />
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {selected.destination} · {selected.start_date} to {selected.end_date} · Budget: ${selected.budget.toFixed(2)} · Estimated: <strong className="text-emerald-600">${selected.estimated_cost.toFixed(2)}</strong>
                  </p>
                </div>
                {selected.status === 'draft' && (
                  <button
                    type="button"
                    onClick={() => prepareBook(selected.id)}
                    className="lw-btn-primary bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400"
                  >
                    <ShieldAlert className="w-4 h-4" /> Request Booking Approval
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-2.5">
                  <h4 className="text-xs font-bold uppercase text-slate-500 flex items-center gap-1.5">
                    <Plane className="w-4 h-4 text-brand-500" /> Transport Options
                  </h4>
                  {(selected.transport_options || []).map((t, i) => (
                    <div key={i} className="flex justify-between items-center text-xs p-2.5 rounded-lg bg-white dark:bg-slate-900">
                      <div>
                        <p className="font-bold">{t.mode}</p>
                        <p className="text-slate-400">{t.provider} · {t.duration}</p>
                      </div>
                      <span className="font-extrabold">${Number(t.estimated_cost).toFixed(2)}</span>
                    </div>
                  ))}
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-2.5">
                  <h4 className="text-xs font-bold uppercase text-slate-500 flex items-center gap-1.5">
                    <BedDouble className="w-4 h-4 text-cyan-500" /> Accommodation Options
                  </h4>
                  {(selected.accommodation_options || []).map((a, i) => (
                    <div key={i} className="flex justify-between items-center text-xs p-2.5 rounded-lg bg-white dark:bg-slate-900">
                      <div>
                        <p className="font-bold">{a.name}</p>
                        <p className="text-slate-400">★ {a.rating} · ${a.nightly_rate}/night</p>
                      </div>
                      <span className="font-extrabold">${Number(a.total_cost).toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase text-slate-500 mb-3">Day-Wise Itinerary</h4>
                <div className="space-y-3">
                  {(selected.itinerary || []).map((day) => (
                    <div key={day.day} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                      <div className="flex items-center justify-between mb-2">
                        <p className="font-bold text-sm text-slate-900 dark:text-white">{day.theme}</p>
                        <span className="text-xs font-semibold text-slate-500">{day.date} · ~${day.estimated_day_cost}/day</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-slate-600 dark:text-slate-300">
                        <div><strong className="text-amber-600">Morning:</strong> {day.morning}</div>
                        <div><strong className="text-sky-600">Afternoon:</strong> {day.afternoon}</div>
                        <div><strong className="text-indigo-600">Evening:</strong> {day.evening}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
