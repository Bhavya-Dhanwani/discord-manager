import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useParams } from "react-router";
import { useServerList } from "@/shared/hooks/useServerList";
import { askConfirm } from "@/shared/utils/dialog";
import { fetchAccess, invitePerson, NO_RIGHTS, removePerson, renewLink, saveAccess, type Person, type Rights } from "../api/access.api";

const linkFor = (token: string) => `${window.location.origin}/?invite=${token}`;

/** Who may use this bot's dashboard, and the form for inviting or changing someone. */
export function useAccess() {
  const { botId = "" } = useParams();
  const queries = useQueryClient();
  const query = useQuery({ queryKey: ["access", botId], queryFn: () => fetchAccess(botId) });
  const servers = useServerList(botId);
  const [email, setEmail] = useState("");
  const [rights, setRights] = useState<Rights>(NO_RIGHTS);
  const [editing, setEditing] = useState<Person | null>(null);
  const [invite, setInvite] = useState<{ email: string; link: string } | null>(null);
  const onSettled = () => queries.invalidateQueries({ queryKey: ["access", botId] });
  const clear = () => { setEditing(null); setEmail(""); setRights(NO_RIGHTS); };

  const add = useMutation({
    mutationFn: () => invitePerson(botId, { ...rights, email }),
    onSuccess: ({ data }) => { setInvite({ email, link: linkFor(data.token) }); clear(); },
    onSettled,
  });
  const save = useMutation({ mutationFn: (id: string) => saveAccess(botId, id, rights), onSuccess: clear, onSettled });
  const renew = useMutation({
    mutationFn: (person: Person) => renewLink(botId, person.id),
    onSuccess: ({ data }, person) => setInvite({ email: person.email, link: linkFor(data.token) }),
    onSettled,
  });
  const remove = useMutation({ mutationFn: (id: string) => removePerson(botId, id), onSettled });

  return {
    query,
    servers: servers.data?.guilds ?? [],
    email,
    setEmail,
    rights,
    setRights,
    editing,
    invite,
    pending: add.isPending || save.isPending || renew.isPending || remove.isPending,
    ready: rights.full || Object.keys(rights.areas).length > 0,
    cancel: clear,
    edit: (person: Person) => {
      setEditing(person);
      setEmail(person.email);
      setRights({ full: person.full, areas: person.areas, guildIds: person.guildIds });
    },
    submit: () => (editing ? save.mutate(editing.id) : add.mutate()),
    renew: renew.mutate,
    remove: async (person: Person) => {
      if (await askConfirm(`Remove ${person.email}? They lose access straight away.`, "Remove")) remove.mutate(person.id);
    },
  };
}
