interface ChoiceRowProps<T extends string> {
  label: string;
  options: Array<{ id: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}

export function ChoiceRow<T extends string>({ label, options, value, onChange }: ChoiceRowProps<T>) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2.5">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={o.id === value}
          onClick={() => onChange(o.id)}
          className={`min-h-14 px-5 text-lg font-bold rounded-2xl border-2 cursor-pointer ${
            o.id === value
              ? 'bg-[#2D736B] border-[#2D736B] text-white'
              : 'bg-white border-[#E3E6DF] hover:border-[#2D736B]'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
