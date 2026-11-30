import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { signIn, signUp } from "../api/auth.api";
import { useAuthContext } from "../state/AuthContext";

/** State and submit logic shared by sign in and sign up. */
export function useAuthForm() {
  const [creating, setCreating] = useState(false);
  const [values, setValues] = useState({ name: "", email: "", password: "" });
  const { start } = useAuthContext();
  const request = useMutation({
    mutationFn: () => (creating ? signUp(values) : signIn({ email: values.email, password: values.password })),
    onSuccess: ({ data }) => start(data),
    meta: { silent: true },
  });

  return {
    creating,
    values,
    pending: request.isPending,
    error: request.error?.message,
    set: (field: keyof typeof values, value: string) => setValues((current) => ({ ...current, [field]: value })),
    toggle: () => { setCreating((current) => !current); request.reset(); },
    submit: (event: FormEvent) => { event.preventDefault(); request.mutate(); },
  };
}
