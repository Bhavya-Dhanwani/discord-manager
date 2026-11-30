import { Load } from "@/shared/ui/Load";
import { Page } from "@/shared/ui/Page";
import { useAlts } from "../hooks/useAlts";
import { DecisionList } from "./DecisionList";
import { LinkForm } from "./LinkForm";
import { SuspectList } from "./SuspectList";

export function AltsPage() {
  const alts = useAlts();

  return (
    <Page title="Alt accounts" description="Find accounts that look like the same person, including people you banned.">
      <Load query={alts.query}>
        {({ suspects, linked, cleared }) => (
          <>
            <SuspectList suspects={suspects} alts={alts} />
            <DecisionList title="Marked as the same person" empty="Nothing linked yet." items={linked} alts={alts} />
            <LinkForm alts={alts} />
            {cleared.length > 0 && <DecisionList title="Marked as unrelated" empty="" items={cleared} alts={alts} />}
          </>
        )}
      </Load>
    </Page>
  );
}
