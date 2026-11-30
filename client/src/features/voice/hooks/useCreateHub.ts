import { useState, type FormEvent } from "react";
import { useAction } from "@/shared/hooks/useAction";
import { useServer } from "@/shared/hooks/useServer";

export function useCreateHub() {
  const [name, setName] = useState("Temp VC");
  const [categoryId, setCategoryId] = useState("");
  const { overview } = useServer();
  const action = useAction();

  return {
    overview,
    name,
    setName,
    categoryId,
    setCategoryId,
    pending: action.isPending,
    submit: (event: FormEvent) => {
      event.preventDefault();
      action.mutate({ method: "post", url: "/voice/hub", body: { name, categoryId } });
    },
  };
}
