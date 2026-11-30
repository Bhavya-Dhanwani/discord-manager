import { Trash2, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/shared/ui/Button";
import { RoleDot } from "@/shared/ui/RoleDot";
import { SaveBar } from "@/shared/ui/SaveBar";
import { Tabs } from "@/shared/ui/Tabs";
import { useRoleEditor, type RoleDraft } from "../hooks/useRoles";
import { RoleDisplay } from "./RoleDisplay";
import { RoleMembers } from "./RoleMembers";
import { RolePermissions } from "./RolePermissions";

interface Props {
  id: string;
  role: RoleDraft;
  onClose: () => void;
}

export function RoleEditor({ id, role, onClose }: Props) {
  const editor = useRoleEditor(id, role, onClose);
  const everyone = role.name === "@everyone";
  const tabs = editor.isNew ? (["display", "permissions"] as const)
    : everyone ? (["permissions"] as const) : (["permissions", "members", "display"] as const);
  const [tab, setTab] = useState<"permissions" | "members" | "display">(tabs[0]);

  return (
    <form className="flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); editor.save(); }}>
      <div className="flex flex-wrap items-center gap-3">
        <RoleDot color={editor.draft.color} />
        <h2 className="min-w-0 flex-1 truncate text-lg font-semibold">{editor.isNew ? "New role" : role.name}</h2>
        {!editor.isNew && !everyone && <Button tone="danger" small disabled={editor.pending} onClick={editor.remove}><Trash2 size={14} /> Delete</Button>}
        <Button tone="ghost" small aria-label="Close" onClick={onClose}><X size={16} /></Button>
      </div>
      <Tabs tabs={tabs} active={tab} onChange={setTab} />
      {tab === "permissions" && <RolePermissions granted={editor.draft.permissions} onChange={editor.setPermission} />}
      {tab === "display" && <RoleDisplay draft={editor.draft} onChange={editor.set} />}
      {tab === "members" && <RoleMembers roleId={id} />}
      <SaveBar changed={editor.changed} pending={editor.pending} onReset={editor.reset} />
    </form>
  );
}
