import { useAction } from "@/shared/hooks/useAction";
import { useServerData } from "@/shared/hooks/useServerData";
import { askConfirm } from "@/shared/utils/dialog";

export interface StaffMember {
  _id: string;
  name: string;
  department: string;
  rank: number;
  points: number;
  strikes: unknown[];
}

export interface Team {
  _id: string;
  name: string;
  description: string;
  memberIds: string[];
  recruiting: boolean;
}

export const useStaff = () => useServerData<{ staff: StaffMember[] }>("/staff");

export function useTeams() {
  const query = useServerData<{ teams: Team[] }>("/teams");
  const action = useAction();
  return {
    query,
    pending: action.isPending,
    remove: (team: Team) => {
      void askConfirm(`Delete the team ${team.name}?`).then((yes) => { if (yes) action.mutate({ method: "delete", url: `/teams/${team._id}` }); });
    },
  };
}
