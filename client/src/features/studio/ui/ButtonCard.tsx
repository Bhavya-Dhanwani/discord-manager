import { Trash2 } from "lucide-react";
import type { RoleOption } from "@/shared/api/server.api";
import { Button } from "@/shared/ui/Button";
import { Field } from "@/shared/ui/Field";
import type { ButtonAction, DesignButton } from "../api/studio.types";

const ACTIONS: Record<ButtonAction, string> = {
  link: "Open a link", role: "Give or remove a role", reply: "Reply privately", ticket: "Open a ticket",
  verify: "Verify the member", start: "Start onboarding", profile: "Make a profile",
};

interface Props {
  roles: RoleOption[];
  value: DesignButton;
  onChange: (value: DesignButton) => void;
  onRemove: () => void;
}

export function ButtonCard({ roles, value, onChange, onRemove }: Props) {
  const set = (change: Partial<DesignButton>) => onChange({ ...value, ...change });

  return (
    <fieldset className="flex flex-col gap-3 rounded-xl bg-raised p-3">
      <legend className="sr-only">Button</legend>
      <div className="flex gap-2">
        <input aria-label="Emoji" placeholder="🎫" maxLength={8} className="!w-16 text-center" value={value.emoji} onChange={(event) => set({ emoji: event.target.value.trim() })} />
        <input aria-label="Button text" placeholder="Button text" required maxLength={80} value={value.label} onChange={(event) => set({ label: event.target.value })} />
        <Button tone="ghost" aria-label="Remove button" onClick={onRemove}><Trash2 size={15} /></Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="When pressed">
          <select value={value.action} onChange={(event) => set({ action: event.target.value as ButtonAction })}>
            {Object.entries(ACTIONS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </Field>
        {value.action !== "link" && (
          <Field label="Colour">
            <select value={value.color} onChange={(event) => set({ color: event.target.value as DesignButton["color"] })}>
              <option value="primary">Blue</option><option value="secondary">Grey</option><option value="success">Green</option><option value="danger">Red</option>
            </select>
          </Field>
        )}
      </div>
      {value.action === "link" && <Field label="Link"><input type="url" required placeholder="https://" value={value.url} onChange={(event) => set({ url: event.target.value })} /></Field>}
      {value.action === "role" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Role">
            <select required value={value.roleId} onChange={(event) => set({ roleId: event.target.value })}>
              <option value="">Choose a role</option>
              {roles.filter((role) => role.assignable).map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
            </select>
          </Field>
          <Field label="What it does">
            <select value={value.mode} onChange={(event) => set({ mode: event.target.value as DesignButton["mode"] })}>
              <option value="toggle">Give, or take back</option><option value="give">Only give</option><option value="remove">Only remove</option>
            </select>
          </Field>
        </div>
      )}
      {value.action === "reply" && <Field label="Private reply. {user} and {server} are filled in."><textarea required rows={3} maxLength={1500} value={value.reply} onChange={(event) => set({ reply: event.target.value })} /></Field>}
    </fieldset>
  );
}
