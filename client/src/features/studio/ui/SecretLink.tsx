import { Copy } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { toastStore } from "@/shared/utils/toast";

/** A secret address with a copy button. */
export function SecretLink({ value }: { value: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex gap-2">
        <input readOnly aria-label="Secret address" value={value} onFocus={(event) => event.target.select()} />
        <Button onClick={() => navigator.clipboard.writeText(value).then(() => toastStore.show("Copied"), () => toastStore.show("Select the address and copy it", true))}><Copy size={15} /> Copy</Button>
      </div>
      <p className="text-[12px] text-warn">Anyone with this address can post in the channel. Keep it private.</p>
    </div>
  );
}
