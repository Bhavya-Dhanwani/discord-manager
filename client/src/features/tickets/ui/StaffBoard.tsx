import { Card } from "@/shared/ui/Card";
import { Empty } from "@/shared/ui/Empty";
import { Load } from "@/shared/ui/Load";
import { Rank } from "@/shared/ui/Rank";
import { useStaffBoard } from "../hooks/useStaffBoard";

export function StaffBoard() {
  const query = useStaffBoard();

  return (
    <Card title="Staff leaderboard">
      <p className="text-[13px] text-muted">Ranked by tickets claimed. A transferred ticket counts for whoever handled it last.</p>
      <Load query={query}>
        {({ staff }) => staff.length === 0 ? <Empty text="Nobody has claimed a ticket yet." /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-[12px] text-muted">
                <tr>
                  <th className="py-2 pr-3 font-medium">#</th>
                  <th className="py-2 pr-3 font-medium">Staff member</th>
                  {["Claimed", "Finished", "Open", "Rating"].map((label) => <th key={label} className="py-2 pl-3 text-right font-medium">{label}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-line border-t border-line">
                {staff.map((member, index) => (
                  <tr key={member.userId}>
                    <td className="py-3 pr-3"><Rank index={index} /></td>
                    <td className="py-3 pr-3 font-medium">{member.name}</td>
                    <td className="py-3 pl-3 text-right font-semibold text-accent-text">{member.claimed}</td>
                    <td className="py-3 pl-3 text-right font-semibold text-ok">{member.finished}</td>
                    <td className="py-3 pl-3 text-right font-semibold text-warn">{member.open}</td>
                    <td className="whitespace-nowrap py-3 pl-3 text-right">
                      {member.rating ? <><span className="text-warn">★</span> {member.rating.toFixed(1)} <span className="text-muted">({member.reviews})</span></> : <span className="text-muted">–</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Load>
    </Card>
  );
}
