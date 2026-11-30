import { useSyncExternalStore } from "react";
import { dialogStore } from "@/shared/utils/dialog";
import { QuestionDialog } from "./QuestionDialog";

export function Dialogs() {
  const question = useSyncExternalStore(dialogStore.subscribe, dialogStore.get);
  return question && <QuestionDialog key={question.text} question={question} />;
}
