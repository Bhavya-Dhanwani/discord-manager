import { get } from "@/shared/api/axiosClient";
import { useServer } from "@/shared/hooks/useServer";
import { askConfirm } from "@/shared/utils/dialog";

/** Removes a form, warning first when it holds answers that are in no export. */
export function useRemoveForm(formId: string, remove: () => void) {
  const { path } = useServer();
  return async () => {
    // a form that was never saved has no answers
    const found = await get<{ total: number; unexported: number }>(`${path}/forms/${formId}/responses`).catch(() => null);
    const warning = !found ? " Its answers could not be checked."
      : found.unexported ? ` Warning: ${found.unexported} answer sheet(s) have never been exported. After saving you cannot see or export them, so export them first.`
        : "";
    if ((found && !found.total) || await askConfirm(`Remove this form?${warning}`, "Remove")) remove();
  };
}
