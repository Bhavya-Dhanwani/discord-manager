import { useServerData } from "@/shared/hooks/useServerData";

export interface StaffStat {
  userId: string;
  name: string;
  claimed: number;
  finished: number;
  open: number;
  rating: number | null;
  reviews: number;
}

export const useStaffBoard = () => useServerData<{ staff: StaffStat[] }>("/tickets/leaderboard");
