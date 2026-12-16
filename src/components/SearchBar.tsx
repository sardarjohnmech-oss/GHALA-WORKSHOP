import { useRef } from 'react';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
}

export function SearchBar({ value, onChange }: SearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleClear = () => {
    onChange('');
    inputRef.current?.focus();
  };

  return (
    <div className="relative">
      <label htmlFor="equipment-search" className="sr-only">
        Search equipment by number, description, or location
      </label>
      <input
        ref={inputRef}
        id="equipment-search"
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search by Eqpt. No., description, or location (e.g. 24000436, SHACKLES, BAY-09)…"
        autoComplete="off"
        className="w-full text-[1.1rem] py-4 pl-[18px] pr-12 border-[3px] border-white rounded-[10px] bg-white text-[#14261b] placeholder:text-[#506357]/80 shadow-[0_8px_24px_rgba(10,92,22,0.25)] focus:outline-[3px] focus:outline-white focus:border-[#108820] [&::-webkit-search-cancel-button]:hidden"
      />
      {value.length > 0 && (
        <button
          type="button"
          onClick={handleClear}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg flex items-center justify-center text-[#506357] hover:text-[#14261b] hover:bg-[#eef6f0] text-2xl leading-none cursor-pointer"
        >
          &times;
        </button>
      )}
    </div>
  );
}
