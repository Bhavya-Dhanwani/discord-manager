import { useCallback } from "react";
import { useDialog } from "@/shared/hooks/useDialog";
import type { Question } from "@/shared/utils/dialog";
import { Button } from "./Button";

export function QuestionDialog({ question }: { question: Question }) {
  const cancel = useCallback(() => question.answer(null), [question]);
  const ref = useDialog(cancel);

  return (
    <dialog ref={ref} onCancel={cancel} aria-label={question.text} className="m-auto w-[min(24rem,calc(100vw-2rem))] rounded-xl border border-line bg-surface p-0 text-text backdrop:bg-black/60">
      <form
        className="flex flex-col gap-4 p-5"
        onSubmit={(event) => {
          event.preventDefault();
          question.answer(String(new FormData(event.currentTarget).get("answer") ?? ""));
        }}
      >
        <p className="font-medium">{question.text}</p>
        {question.value !== undefined && <input name="answer" aria-label={question.text} defaultValue={question.value} required autoFocus />}
        <div className="flex justify-end gap-2">
          <Button tone="ghost" onClick={cancel}>Cancel</Button>
          <Button type="submit" tone={question.danger ? "danger" : "primary"}>{question.action}</Button>
        </div>
      </form>
    </dialog>
  );
}
