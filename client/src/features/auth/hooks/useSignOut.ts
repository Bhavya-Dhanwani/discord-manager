import { useMutation } from "@tanstack/react-query";
import { signOut } from "../api/auth.api";
import { useAuthContext } from "../state/AuthContext";

export function useSignOut() {
  const { user, end } = useAuthContext();
  const request = useMutation({ mutationFn: signOut, onSettled: end, meta: { silent: true } });
  return { name: user?.name ?? "", signOut: () => request.mutate() };
}
