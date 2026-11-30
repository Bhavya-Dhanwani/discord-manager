import { PERMISSION_GROUPS } from "@/shared/utils/permissions";
import { CHANNEL_PERMISSIONS, type Overwrite } from "../hooks/useChannels";
import { TriState } from "./TriState";

interface Props {
  overwrite: Overwrite;
  disabled: boolean;
  onChange: (permission: string, value: boolean | null) => void;
}

export function PermissionGrid({ overwrite, disabled, onChange }: Props) {
  // anything already set stays visible even if it is not one of the common ones
  const shown = new Set([...CHANNEL_PERMISSIONS, ...overwrite.allow, ...overwrite.deny]);

  return (
    <div className="flex flex-col gap-4">
      {PERMISSION_GROUPS.map((group) => {
        const items = group.items.filter(([key]) => shown.has(key));
        if (!items.length) return null;
        return (
          <section key={group.title}>
            <h4 className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">{group.title}</h4>
            <ul className="divide-y divide-line">
              {items.map(([key, label, hint]) => (
                <li key={key} className="flex items-center justify-between gap-4 py-2.5">
                  <span className="min-w-0">
                    <span className="block font-medium">{label}</span>
                    <span className="block text-[13px] text-muted">{hint}</span>
                  </span>
                  <TriState
                    label={label}
                    disabled={disabled}
                    value={overwrite.allow.includes(key) ? true : overwrite.deny.includes(key) ? false : null}
                    onChange={(value) => onChange(key, value)}
                  />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
