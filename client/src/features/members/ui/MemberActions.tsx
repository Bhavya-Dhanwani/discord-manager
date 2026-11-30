import { Ban, DoorOpen, Eraser, HeadphoneOff, Headphones, Lock, LockOpen, Mic, MicOff, PhoneOff, Timer, TimerOff, TriangleAlert } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { Field } from "@/shared/ui/Field";
import { useMemberActions, type Member } from "../hooks/useMembers";

const MODERATE = [
  ["warn", "Warn", TriangleAlert], ["timeout", "Time out", Timer], ["quarantine", "Quarantine", Lock], ["unquarantine", "Release", LockOpen],
  ["kick", "Kick", DoorOpen], ["softban", "Softban", Eraser], ["ban", "Ban", Ban],
] as const;
const VOICE = [
  ["mute", "Mute", MicOff], ["unmute", "Unmute", Mic], ["deafen", "Deafen", HeadphoneOff], ["undeafen", "Undeafen", Headphones], ["disconnect", "Disconnect", PhoneOff],
] as const;

export function MemberActions({ member }: { member: Member }) {
  const actions = useMemberActions(member.id);
  const buttons = [
    ...MODERATE,
    ...(member.timedOut ? [["untimeout", "End timeout", TimerOff] as const] : []),
    ...(member.inVoice ? VOICE : []),
  ];

  return (
    <section className="flex flex-col gap-3">
      <h3 className="font-semibold">Actions</h3>
      <div className="grid grid-cols-[1fr_7rem] gap-3">
        <Field label="Reason"><input maxLength={400} placeholder="Optional" value={actions.reason} onChange={(event) => actions.setReason(event.target.value)} /></Field>
        <Field label="Minutes"><input type="number" min={1} max={40320} value={actions.minutes} onChange={(event) => actions.setMinutes(Number(event.target.value))} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {buttons.map(([name, label, Icon]) => (
          <Button key={name} small tone={["ban", "kick", "softban", "quarantine"].includes(name) ? "danger" : "plain"} disabled={actions.pending} onClick={() => actions.run(name)}>
            <Icon aria-hidden size={14} /> {label}
          </Button>
        ))}
      </div>
    </section>
  );
}
