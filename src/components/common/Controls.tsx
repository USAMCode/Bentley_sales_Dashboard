import { Search } from 'lucide-react';
import type { ReactNode } from 'react';

export function SegmentedControl<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => <button key={o.value} type="button" className="seg__btn" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>{o.label}</button>)}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder, label, width = 210 }: { value: string; onChange: (v: string) => void; placeholder: string; label: string; width?: number }) {
  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">{label}</span>
      <Search size={14} className="pointer-events-none absolute left-2.5 text-ink-4" aria-hidden="true" />
      <input type="search" className="inp !pl-8" style={{ width }} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export function SelectInput({ value, onChange, options, label }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; label: string }) {
  return (
    <label className="inline-flex items-center">
      <span className="sr-only">{label}</span>
      <select className="inp" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}
