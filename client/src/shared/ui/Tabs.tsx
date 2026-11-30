interface Props<T extends string> {
  tabs: readonly T[];
  active: T;
  onChange: (tab: T) => void;
}

export function Tabs<T extends string>({ tabs, active, onChange }: Props<T>) {
  return (
    <div role="tablist" className="flex shrink-0 gap-1 self-start overflow-x-auto rounded-lg bg-surface p-1 ring-1 ring-inset ring-line max-w-full">
      {tabs.map((tab) => (
        <button
          key={tab}
          type="button"
          role="tab"
          aria-selected={tab === active}
          onClick={() => onChange(tab)}
          className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-[13px] font-medium capitalize transition-colors ${tab === active ? "bg-hover text-text" : "text-muted hover:text-text"}`}
        >
          {tab}
        </button>
      ))}
    </div>
  );
}
