import { Copy, Mail } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { toastStore } from "@/shared/utils/toast";

/** The one-time link, ready to copy or send from your own mail app. */
export function InviteLink({ email, link }: { email: string; link: string }) {
  const mail = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent("Your dashboard invite")}&body=${encodeURIComponent(`Open this link and sign in (or create an account) with ${email}:\n\n${link}\n\nThe link works for 7 days.`)}`;
  return (
    <Card title={`Send this link to ${email}`} hint="It works once, for 7 days, and only for that email. It is not shown again.">
      <div className="flex flex-col gap-3">
        <input readOnly aria-label="Invite link" value={link} onFocus={(event) => event.target.select()} />
        <div className="flex flex-wrap gap-2">
          <Button tone="primary" onClick={() => navigator.clipboard.writeText(link).then(() => toastStore.show("Link copied"), () => toastStore.show("Select the link and copy it", true))}><Copy size={15} /> Copy link</Button>
          <a href={mail} className="inline-flex h-10 items-center gap-2 rounded-lg bg-raised px-4 font-medium ring-1 ring-inset ring-line hover:bg-hover"><Mail size={15} /> Send by email</a>
        </div>
      </div>
    </Card>
  );
}
