import { Button } from "@/shared/ui/Button";
import { Field } from "@/shared/ui/Field";
import { useRoleStyle } from "../hooks/useRoleStyle";
import type { SidebarRole } from "../hooks/useSidebar";

export function RoleStyle({ role, icons, onClose }: { role: SidebarRole; icons: boolean; onClose: () => void }) {
  const style = useRoleStyle(role, onClose);

  return (
    // inside the order form, so Enter saves this role only
    <div
      className="flex flex-col gap-3 rounded-lg border border-line bg-raised p-3"
      onKeyDown={(event) => { if (event.key === "Enter" && event.target instanceof HTMLInputElement) { event.preventDefault(); style.save(); } }}
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_6rem_6rem]">
        <Field label="Name"><input maxLength={100} value={style.look.name} onChange={(event) => style.set({ name: event.target.value })} /></Field>
        <Field label="Colour"><input type="color" value={style.look.color} onChange={(event) => style.set({ color: event.target.value })} /></Field>
        <Field label="Icon"><input maxLength={8} placeholder="⭐" disabled={!icons} value={style.look.icon} onChange={(event) => style.set({ icon: event.target.value.trim() })} /></Field>
      </div>
      {!icons && <p className="text-[13px] text-muted">Role icons need a server with boost level 2.</p>}
      <div className="flex flex-wrap gap-2">
        <Button small tone="primary" disabled={style.pending || !style.look.name.trim()} onClick={style.save}>Save role</Button>
        <Button small disabled={style.plain} onClick={style.clearColor}>No colour</Button>
        <Button small tone="ghost" onClick={onClose}>Cancel</Button>
      </div>
    </div>
  );
}
