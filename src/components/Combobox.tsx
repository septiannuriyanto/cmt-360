import React, { useId, useMemo, useRef, useState } from 'react';
import { ChevronDown, Loader2, Plus, Search, X } from 'lucide-react';

interface ComboboxOption {
  value: string;
  label: string;
}

interface ComboboxProps {
  value: string;
  onChange: (value: string) => void;
  options: ComboboxOption[];
  // Shown when nothing is selected (value '')
  placeholder?: string;
  ariaLabel?: string;
  // Offer "Add …" when the typed text matches no option exactly; may be async (e.g. creating a record)
  onCreate?: (text: string) => void | Promise<void>;
  createLabel?: (text: string) => string;
  // The value is the text itself (e.g. make/model): typing sets it directly and options are only suggestions
  freeText?: boolean;
  id?: string;
}

// Type-to-filter dropdown: matches anywhere in the label; arrows + Enter to pick, Esc to close.
// Clearing (✕) sets the value back to ''. With onCreate, unmatched text can be added as a new entry.
const Combobox: React.FC<ComboboxProps> = ({ value, onChange, options, placeholder = 'Select...', ariaLabel, onCreate, createLabel = (t) => `Add "${t}"`, freeText, id }) => {
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlight, setHighlight] = useState(0);
  const [creating, setCreating] = useState(false);

  const selected = options.find((o) => o.value === value) ?? (freeText && value ? { value, label: value } : undefined);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
    // Typing the exact suggestion leaves nothing to suggest
    return freeText && filtered.length === 1 && filtered[0].value === query ? [] : filtered;
  }, [options, query, freeText]);

  const createText = query.trim();
  const canCreate = !!onCreate && !!createText && !options.some((o) => o.label.toLowerCase() === createText.toLowerCase());
  // The "Add …" row sits after the matches and takes part in keyboard navigation
  const itemCount = matches.length + (canCreate ? 1 : 0);

  const openList = () => {
    // Free text keeps what's there so it can be edited
    setQuery(freeText ? value : '');
    setHighlight(freeText ? -1 : Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };

  const pick = (option: ComboboxOption) => {
    onChange(option.value);
    setOpen(false);
    setQuery('');
    inputRef.current?.blur();
  };

  const create = async () => {
    if (!onCreate || !createText) return;
    setCreating(true);
    try {
      await onCreate(createText);
    } finally {
      setCreating(false);
      setOpen(false);
      setQuery('');
      inputRef.current?.blur();
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) return openList();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setHighlight((h) => (itemCount ? (h + step + itemCount) % itemCount : 0));
    } else if (e.key === 'Enter') {
      if (!open) return;
      if (matches[highlight]) {
        e.preventDefault();
        pick(matches[highlight]);
      } else if (canCreate && highlight === matches.length) {
        e.preventDefault();
        create();
      } else if (freeText) {
        // Keep the typed text and close instead of submitting the form
        e.preventDefault();
        setOpen(false);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
      setQuery('');
    }
  };

  const activeId = open && highlight >= 0 && highlight < itemCount ? `${listId}-${highlight}` : undefined;

  return (
    <div style={{ position: 'relative' }}>
      <Search size={16} style={{ position: 'absolute', left: '0.875rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-color)', opacity: 0.45, pointerEvents: 'none' }} />
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        aria-label={ariaLabel ?? placeholder}
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeId}
        className="input-field"
        // Typing shows the query; otherwise the current selection
        value={open ? query : selected?.label ?? ''}
        placeholder={open && selected ? selected.label : placeholder}
        onFocus={openList}
        onClick={() => !open && openList()}
        disabled={creating}
        onChange={(e) => {
          setQuery(e.target.value);
          setHighlight(freeText ? -1 : 0);
          if (freeText) onChange(e.target.value);
          if (!open) setOpen(true);
        }}
        onKeyDown={onKeyDown}
        // Delay so a click on an option registers before the list closes
        onBlur={() => setTimeout(() => { setOpen(false); setQuery(''); }, 120)}
        style={{ paddingLeft: '2.4rem', paddingRight: value ? '4rem' : '2.5rem', textOverflow: 'ellipsis' }}
      />
      {value && (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => { onChange(''); setQuery(''); }}
          aria-label="Clear selection"
          style={{ position: 'absolute', right: '2.25rem', top: '50%', transform: 'translateY(-50%)', display: 'flex', color: 'var(--text-color)', opacity: 0.5 }}
        >
          <X size={16} />
        </button>
      )}
      <ChevronDown
        size={18}
        style={{ position: 'absolute', right: '0.875rem', top: '50%', transform: `translateY(-50%) rotate(${open ? 180 : 0}deg)`, transition: 'transform 0.15s ease', color: 'var(--text-color)', opacity: 0.5, pointerEvents: 'none' }}
      />

      {open && (matches.length > 0 || canCreate || !freeText) && (
        <ul
          id={listId}
          role="listbox"
          style={{
            position: 'absolute',
            top: 'calc(100% + 0.35rem)',
            left: 0,
            right: 0,
            zIndex: 20,
            maxHeight: '280px',
            overflowY: 'auto',
            listStyle: 'none',
            margin: 0,
            padding: '0.35rem',
            backgroundColor: 'var(--bg-color)',
            border: '1px solid var(--border-color)',
            borderRadius: '0.75rem',
            boxShadow: '0 12px 28px rgba(0,0,0,0.12)',
          }}
        >
          {matches.length === 0 && !canCreate && !freeText && (
            <li style={{ padding: '0.6rem 0.75rem', fontSize: '0.875rem', color: 'var(--text-color)', opacity: 0.6 }}>No matches</li>
          )}
          {matches.map((o, i) => {
            const isSelected = o.value === value;
            return (
              <li
                key={o.value}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={isSelected}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(o)}
                onMouseEnter={() => setHighlight(i)}
                style={{
                  padding: '0.55rem 0.75rem',
                  borderRadius: '0.5rem',
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                  color: 'var(--text-color)',
                  fontWeight: isSelected ? 600 : 400,
                  backgroundColor: i === highlight ? 'var(--surface-color)' : 'transparent',
                }}
              >
                {o.label}
              </li>
            );
          })}
          {canCreate && (
            <li
              id={`${listId}-${matches.length}`}
              role="option"
              aria-selected={false}
              onMouseDown={(e) => e.preventDefault()}
              onClick={create}
              onMouseEnter={() => setHighlight(matches.length)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.55rem 0.75rem',
                marginTop: matches.length ? '0.25rem' : 0,
                borderTop: matches.length ? '1px solid var(--border-color)' : 'none',
                borderRadius: '0.5rem',
                fontSize: '0.9rem',
                fontWeight: 600,
                cursor: 'pointer',
                color: '#a855f7',
                backgroundColor: highlight === matches.length ? 'var(--surface-color)' : 'transparent',
              }}
            >
              {creating ? <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} /> : <Plus size={15} />}
              {createLabel(createText)}
            </li>
          )}
        </ul>
      )}
    </div>
  );
};

export default Combobox;
