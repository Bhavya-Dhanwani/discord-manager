import { get } from "@/shared/api/axiosClient";
import { useAction } from "@/shared/hooks/useAction";
import { useServer } from "@/shared/hooks/useServer";
import { useServerData } from "@/shared/hooks/useServerData";
import { askConfirm } from "@/shared/utils/dialog";
export interface FormResponse {
  _id: string;
  userName: string;
  answers: { label: string; value: string }[];
  status: string;
  createdAt: string;
  exportedAt?: string | null;
}

export function useResponses(formId: string) {
  const query = useServerData<{ responses: FormResponse[]; total: number; unexported: number }>(`/forms/${formId}/responses`);
  const action = useAction();
  const { path } = useServer();
  const responses = query.data?.responses ?? [];
  const total = query.data?.total ?? 0;
  const unexported = query.data?.unexported ?? 0;
  // asks before deleting, and louder when something would be lost for good
  const sure = (what: string, lost: number) => (lost
    ? askConfirm(`Warning: ${lost} answer sheet(s) here have never been exported. Delete ${what} anyway? They cannot be brought back.`, "Delete without exporting")
    : askConfirm(`Delete ${what}? This cannot be undone.`, "Delete"));

  return {
    query,
    error: query.error?.message,
    responses,
    total,
    unexported,
    pending: action.isPending,
    post: () => action.mutate({ method: "post", url: `/forms/${formId}/post` }),
    download: async (format: "csv" | "html") => {
      const file = await get<{ name: string; content: string }>(`${path}/forms/${formId}/export`, { format });
      const url = URL.createObjectURL(new Blob([file.content], { type: format === "csv" ? "text/csv" : "text/html" }));
      Object.assign(document.createElement("a"), { href: url, download: file.name }).click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      await query.refetch();
    },
    removeExported: async () => {
      if (await sure(`the ${total - unexported} exported answer sheet(s)? Check your file opens first`, 0)) action.mutate({ method: "delete", url: `/forms/${formId}/responses?which=exported` });
    },
    removeAll: async () => {
      if (await sure(`all ${total} answer sheet(s)`, unexported)) action.mutate({ method: "delete", url: `/forms/${formId}/responses?which=all${unexported ? "&unexported=delete" : ""}` });
    },
    remove: async (item: FormResponse) => {
      const lost = item.exportedAt ? 0 : 1;
      if (await sure("these answers", lost)) action.mutate({ method: "delete", url: `/forms/responses/${item._id}${lost ? "?unexported=delete" : ""}` });
    },
  };
}
