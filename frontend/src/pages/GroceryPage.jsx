import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { Check, Plus, ShieldAlert, ShoppingCart, Sparkles, Trash2 } from 'lucide-react';
import { apiFetch } from '../api/client';
import StatusBadge from '../components/StatusBadge';

export default function GroceryPage() {
  const navigate = useNavigate();
  const outlet = useOutletContext();
  const [lists, setLists] = useState([]);
  const [frequent, setFrequent] = useState([]);
  const [activeList, setActiveList] = useState(null);
  const [newListTitle, setNewListTitle] = useState('');
  const [itemForm, setItemForm] = useState({ name: '', quantity: '1', unit: 'pcs', estimated_price: '4.50' });
  const [feedback, setFeedback] = useState('');

  const loadData = useCallback(async () => {
    const [gLists, freq] = await Promise.all([apiFetch('/groceries/lists'), apiFetch('/groceries/frequent')]);
    setLists(gLists);
    setFrequent(freq);
    if (gLists.length > 0) {
      setActiveList((prev) => (prev ? gLists.find((l) => l.id === prev.id) || gLists[0] : gLists[0]));
    } else {
      setActiveList(null);
    }
    if (outlet?.refreshBadges) outlet.refreshBadges();
  }, [outlet]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const createList = async (e) => {
    e.preventDefault();
    if (!newListTitle.trim()) return;
    const created = await apiFetch('/groceries/lists', {
      method: 'POST',
      body: JSON.stringify({ title: newListTitle.trim(), list_type: 'weekly' }),
    });
    setNewListTitle('');
    setActiveList(created);
    loadData();
  };

  const generateWeekly = async () => {
    const created = await apiFetch('/groceries/lists/generate-weekly', { method: 'POST' });
    setActiveList(created);
    setFeedback(`Generated AI weekly restock list '${created.title}'.`);
    loadData();
  };

  const addItem = async (e) => {
    e.preventDefault();
    if (!activeList || !itemForm.name.trim()) return;
    await apiFetch(`/groceries/lists/${activeList.id}/items`, {
      method: 'POST',
      body: JSON.stringify({
        name: itemForm.name.trim(),
        quantity: Number(itemForm.quantity || 1),
        unit: itemForm.unit || 'pcs',
        estimated_price: Number(itemForm.estimated_price || 0),
      }),
    });
    setItemForm({ name: '', quantity: '1', unit: 'pcs', estimated_price: '4.50' });
    loadData();
  };

  const addFrequent = async (f) => {
    if (!activeList) return;
    await apiFetch(`/groceries/lists/${activeList.id}/items`, {
      method: 'POST',
      body: JSON.stringify({
        name: f.name,
        category: f.category,
        quantity: 1,
        unit: f.unit,
        estimated_price: f.estimated_price,
      }),
    });
    loadData();
  };

  const toggleItem = async (item) => {
    await apiFetch(`/groceries/items/${item.id}`, {
      method: 'PUT',
      body: JSON.stringify({ is_checked: !item.is_checked }),
    });
    loadData();
  };

  const deleteItem = async (id) => {
    await apiFetch(`/groceries/items/${id}`, { method: 'DELETE' });
    loadData();
  };

  const prepareOrder = async (listId) => {
    const res = await apiFetch(`/groceries/lists/${listId}/prepare-order`, { method: 'POST' });
    setFeedback(res.message);
    loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Smart Grocery Manager</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Auto-categorized lists, frequent item memory, weekly AI restock plans, and approval-gated ordering.
          </p>
        </div>
        <button type="button" onClick={generateWeekly} className="lw-btn-primary">
          <Sparkles className="w-4 h-4" /> Generate Weekly Smart List
        </button>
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
          <div className="lw-card p-5 space-y-3">
            <h3 className="font-bold text-sm">Shopping Lists ({lists.length})</h3>
            <form onSubmit={createList} className="flex gap-2">
              <input
                className="lw-input py-2 text-xs"
                value={newListTitle}
                onChange={(e) => setNewListTitle(e.target.value)}
                placeholder="New list title..."
              />
              <button type="submit" className="lw-btn-primary px-3 py-2">
                <Plus className="w-4 h-4" />
              </button>
            </form>
            <div className="space-y-2">
              {lists.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setActiveList(l)}
                  className={`w-full text-left p-3 rounded-xl border flex items-center justify-between transition ${
                    activeList?.id === l.id
                      ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-500/10'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">{l.title}</p>
                    <p className="text-[11px] text-slate-500">{l.items.length} items · ${l.estimated_total.toFixed(2)}</p>
                  </div>
                  <StatusBadge status={l.status} />
                </button>
              ))}
            </div>
          </div>

          <div className="lw-card p-5">
            <h3 className="font-bold text-sm mb-3">Frequently Purchased Items</h3>
            <div className="flex flex-wrap gap-2">
              {frequent.map((f, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => addFrequent(f)}
                  className="text-xs px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-brand-50 dark:hover:bg-brand-500/20 text-slate-700 dark:text-slate-200 font-medium transition"
                >
                  + {f.name} (${f.estimated_price.toFixed(2)})
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 lw-card p-5 space-y-5">
          {!activeList ? (
            <p className="text-sm text-slate-400 py-10 text-center">Create or generate a grocery list to begin.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <div className="flex items-center gap-2.5">
                    <ShoppingCart className="w-5 h-5 text-emerald-500" />
                    <h2 className="text-lg font-extrabold">{activeList.title}</h2>
                    <StatusBadge status={activeList.status} />
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Estimated Basket Total: <strong className="text-slate-900 dark:text-white">${activeList.estimated_total.toFixed(2)}</strong>
                  </p>
                </div>
                {activeList.status === 'active' && activeList.items.length > 0 && (
                  <button
                    type="button"
                    onClick={() => prepareOrder(activeList.id)}
                    className="lw-btn-primary bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400"
                  >
                    <ShieldAlert className="w-4 h-4" /> Request Order Approval
                  </button>
                )}
              </div>

              <form onSubmit={addItem} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                <input
                  required
                  className="lw-input sm:col-span-2 py-2 text-xs"
                  placeholder="Item name (auto-categorized)..."
                  value={itemForm.name}
                  onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                />
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  className="lw-input py-2 text-xs"
                  placeholder="Qty"
                  value={itemForm.quantity}
                  onChange={(e) => setItemForm({ ...itemForm, quantity: e.target.value })}
                />
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className="lw-input py-2 text-xs"
                  placeholder="Est. $"
                  value={itemForm.estimated_price}
                  onChange={(e) => setItemForm({ ...itemForm, estimated_price: e.target.value })}
                />
                <button type="submit" className="lw-btn-primary py-2 text-xs">
                  <Plus className="w-4 h-4" /> Add Item
                </button>
              </form>

              <div className="space-y-2">
                {activeList.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60"
                  >
                    <button
                      type="button"
                      onClick={() => toggleItem(item)}
                      className="flex items-center gap-3 text-left min-w-0 flex-1"
                    >
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                          item.is_checked
                            ? 'bg-emerald-500 border-emerald-500 text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {item.is_checked && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <p className={`text-sm font-semibold truncate ${item.is_checked ? 'line-through text-slate-400' : ''}`}>
                          {item.name}
                        </p>
                        <p className="text-[11px] text-slate-500 capitalize">
                          {item.category.replace('_', ' ')} · {item.quantity} {item.unit}
                        </p>
                      </div>
                    </button>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-bold">${(item.estimated_price * item.quantity).toFixed(2)}</span>
                      <button type="button" onClick={() => deleteItem(item.id)} className="p-1 text-slate-400 hover:text-rose-500">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
