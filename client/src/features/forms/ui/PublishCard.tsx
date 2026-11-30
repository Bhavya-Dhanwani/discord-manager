import { Download, Send, Trash2 } from "lucide-react";
import type { Form } from "@/features/settings/api/config.types";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { formatDateTime } from "@/shared/utils/format";
import { useResponses } from "../hooks/useResponses";

/** Posting one saved form and reading what members answered. */
export function PublishCard({ form }: { form: Form }) {
  const answers = useResponses(form.id);

  return (
    <Card
      title={form.name}
      hint={`${answers.total} answer sheet(s), ${answers.unexported} not exported yet`}
      action={<Button small tone="primary" disabled={answers.pending || !form.channelId || !form.resultsChannelId} onClick={answers.post}><Send size={14} /> {form.messageId ? "Update in Discord" : "Post in the form channel"}</Button>}
    >
      {(!form.channelId || !form.resultsChannelId) && <p className="text-[13px] text-muted">Choose the form channel and where answers go, then save.</p>}
      {answers.error && <p role="alert" className="text-[13px] text-danger">{answers.error}</p>}
      {answers.responses.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <Button small onClick={() => answers.download("csv")}><Download size={14} /> Spreadsheet (CSV)</Button>
            <Button small onClick={() => answers.download("html")}><Download size={14} /> Web page (HTML)</Button>
            {answers.total > answers.unexported && <Button small tone="danger" disabled={answers.pending} onClick={answers.removeExported}><Trash2 size={14} /> Delete exported ({answers.total - answers.unexported})</Button>}
            <Button small tone="danger" disabled={answers.pending} onClick={answers.removeAll}><Trash2 size={14} /> Delete all</Button>
          </div>
          <ul className="max-h-96 divide-y divide-line overflow-y-auto">
            {answers.responses.slice(0, 100).map((item) => (
              <li key={item._id} className="py-2">
                <details>
                  <summary className="text-sm"><span className="font-medium">{item.userName}</span> <span className="text-muted">· {formatDateTime(item.createdAt)} · {item.status}{item.exportedAt ? " · exported" : " · not exported"}</span></summary>
                  <dl className="mt-2 flex flex-col gap-1.5 text-[13px]">
                    {item.answers.map((answer, index) => <div key={index}><dt className="text-muted">{answer.label}</dt><dd className="whitespace-pre-wrap break-words">{answer.value || "no answer"}</dd></div>)}
                  </dl>
                  <Button small tone="danger" className="mt-2" onClick={() => answers.remove(item)}><Trash2 size={14} /> Delete</Button>
                </details>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
