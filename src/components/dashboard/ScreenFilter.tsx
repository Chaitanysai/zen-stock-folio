import { Search } from "lucide-react";

interface ScreenFilterProps {
  label: string;
  value: string;
  count: number;
  onChange: (value: string) => void;
}

export function ScreenFilter({ label, value, count, onChange }: ScreenFilterProps) {
  return (
    <div className="ledger-filter">
      <label>
        <Search size={16} aria-hidden="true" />
        <input type="search" aria-label={label} placeholder={label}
          value={value} onChange={event => onChange(event.target.value)} />
      </label>
      <span role="status">{count ? count + (count === 1 ? " result" : " results") : "No matches"}</span>
    </div>
  );
}
