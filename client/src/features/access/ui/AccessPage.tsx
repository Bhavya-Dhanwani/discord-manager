import { ArrowLeft } from "lucide-react";
import { Link } from "react-router";
import { Load } from "@/shared/ui/Load";
import { Page } from "@/shared/ui/Page";
import { useAccess } from "../hooks/useAccess";
import { InviteForm } from "./InviteForm";
import { InviteLink } from "./InviteLink";
import { PeopleList } from "./PeopleList";

export function AccessPage() {
  const access = useAccess();

  return (
    <main className="px-4 py-8">
      <Page title="Share access" description="Let other people use this dashboard, with as much or as little access as you choose.">
        <Link to="/" className="flex items-center gap-2 self-start text-[13px] text-muted hover:text-text"><ArrowLeft size={14} /> All bots</Link>
        <Load query={access.query}>
          {({ areas, people }) => (
            <>
              {access.invite && <InviteLink {...access.invite} />}
              <InviteForm access={access} areas={areas} />
              <PeopleList access={access} areas={areas} people={people} />
            </>
          )}
        </Load>
      </Page>
    </main>
  );
}
