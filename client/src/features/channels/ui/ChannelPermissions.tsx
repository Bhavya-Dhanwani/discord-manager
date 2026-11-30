import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import type { RoleOption } from "@/shared/api/server.api";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Empty } from "@/shared/ui/Empty";
import { Menu } from "@/shared/ui/Menu";
import type { Channel, useChannelEditor } from "../hooks/useChannels";
import { PermissionGrid } from "./PermissionGrid";

interface Props {
  channel: Channel;
  roles: RoleOption[];
  editor: ReturnType<typeof useChannelEditor>;
}

export function ChannelPermissions({ channel, roles, editor }: Props) {
  // which role or member entry is being edited is purely visual
  const [targetId, setTargetId] = useState("");
  const current = channel.overwrites.find((item) => item.id === targetId) ?? channel.overwrites[0];

  return (
    <Card title="Who can do what here" hint="Changes apply immediately.">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {channel.overwrites.map((item) => (
          <button key={item.id} type="button" aria-pressed={item.id === current?.id} onClick={() => setTargetId(item.id)} className={`h-8 rounded-lg px-3 text-[13px] font-medium ring-1 ring-inset ${item.id === current?.id ? "bg-accent/15 text-accent-text ring-accent/50" : "bg-raised ring-line"}`}>
            {item.name}
          </button>
        ))}
        <Menu
          label="Add a role to this channel"
          disabled={editor.pending}
          trigger={<><Plus size={14} /> Add role</>}
          items={roles.filter((role) => !channel.overwrites.some((item) => item.id === role.id))}
          onPick={(roleId) => { editor.addRole(roleId); setTargetId(roleId); }}
        />
      </div>
      {!current ? <Empty text="No special rules. Add a role to allow or deny something in this channel." /> : (
        <>
          <PermissionGrid overwrite={current} disabled={editor.pending} onChange={(permission, value) => editor.setPermission(current, permission, value)} />
          <Button tone="danger" small className="mt-3" disabled={editor.pending} onClick={() => editor.removeTarget(current.id)}><Trash2 size={14} /> Remove {current.name}</Button>
        </>
      )}
    </Card>
  );
}
