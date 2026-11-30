import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { toastStore } from "@/shared/utils/toast";
import { acceptInvite } from "../api/access.api";

export const inviteToken = () => new URLSearchParams(window.location.search).get("invite");

/** Takes up the invite in the address bar once someone is signed in. */
export function useInvite(signedIn: boolean) {
  const queries = useQueryClient();
  const done = useRef(false);

  useEffect(() => {
    const token = inviteToken();
    if (!signedIn || !token || done.current) return;
    done.current = true;
    // the secret leaves the address bar and the history straight away
    window.history.replaceState(null, "", window.location.pathname);
    acceptInvite(token).then(
      ({ message }) => { toastStore.show(message); void queries.invalidateQueries({ queryKey: ["bots"] }); },
      (error: Error) => toastStore.show(error.message, true),
    );
  }, [signedIn, queries]);
}
