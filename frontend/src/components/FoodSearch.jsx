import { useEffect, useId, useState } from 'react';
import { Search } from 'lucide-react';
import { api } from '../lib/api.js';
import { useDebounced } from '../lib/hooks.js';
import { Spinner } from './ui.jsx';

// Searches the food database by name or alias. Calls onPick(food).
export default function FoodSearch({ onPick, placeholder = 'Search foods, e.g. rice, eggs, chicken', autoFocus = false }) {
  const [q, setQ] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const debounced = useDebounced(q, 250);
  const listId = useId();

  useEffect(() => {
    if (debounced.trim().length < 2) {
      setItems([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    api
      .get('/foods', { params: { q: debounced.trim(), limit: 8 } })
      .then((r) => !cancelled && (setItems(r.data.items), setActive(0)))
      .catch(() => !cancelled && setItems([]))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [debounced]);

  const choose = (f) => {
    onPick(f);
    setQ('');
    setItems([]);
    setOpen(false);
  };

  return (
    <div className="relative">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-steel" aria-hidden="true" />
        <input
          className="field pl-9"
          value={q}
          autoFocus={autoFocus}
          placeholder={placeholder}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (!items.length) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive((a) => Math.min(items.length - 1, a + 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((a) => Math.max(0, a - 1));
            } else if (e.key === 'Enter') {
              e.preventDefault();
              choose(items[active]);
            }
          }}
          role="combobox"
          aria-expanded={open && items.length > 0}
          aria-controls={listId}
          aria-label="Search the food database"
        />
        {loading && <Spinner className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2" />}
      </div>
      {open && items.length > 0 && (
        <ul id={listId} role="listbox" className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-[18px] border border-rule bg-white py-1 shadow-lg">
          {items.map((f, i) => (
            <li
              key={f._id}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(f);
              }}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-center justify-between gap-3 px-3 py-2 ${i === active ? 'bg-chalk' : ''}`}
            >
              <span className="min-w-0">
                <span className="block truncate font-medium">{f.name}</span>
                <span className="block text-[13px] text-steel">{f.servingDescription}{!f.verified && ' · unverified'}</span>
              </span>
              <span className="num shrink-0 text-[17px] font-semibold">{Math.round(f.calories)} kcal</span>
            </li>
          ))}
        </ul>
      )}
      {open && !loading && debounced.trim().length >= 2 && items.length === 0 && (
        <p className="absolute z-20 mt-1 w-full rounded-[18px] border border-rule bg-white px-3 py-2.5 text-[14px] text-steel shadow-lg">No food matches “{debounced}”. Try another spelling.</p>
      )}
    </div>
  );
}
