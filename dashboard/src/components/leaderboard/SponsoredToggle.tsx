'use client';

interface SponsoredToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function SponsoredToggle({ checked, onChange }: SponsoredToggleProps) {
  return (
    <label className="flex items-center gap-2 text-sm text-[#6e6e73] cursor-pointer select-none">
      <div
        className={`relative w-9 h-5 rounded-full transition-colors duration-200 ${
          checked ? 'bg-[#0071e3]' : 'bg-[#d2d2d7]'
        }`}
        onClick={() => onChange(!checked)}
        role="switch"
        aria-checked={checked}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onChange(!checked);
          }
        }}
      >
        <div
          className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform duration-200 shadow-sm ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </div>
      Exclude Sponsored
    </label>
  );
}
