import { ActivityList } from "@/shared/ui/ActivityList";
import { Card } from "@/shared/ui/Card";
import { Field } from "@/shared/ui/Field";
import { SearchInput } from "@/shared/ui/SearchInput";
import { useViewer } from "../hooks/useViewer";

export function ViewerCard() {
  const viewer = useViewer();

  return (
    <Card title="Log viewer" hint="Open an exported JSON file to read it here. HTML exports open on their own in any browser.">
      <Field label="Exported file"><input type="file" accept="application/json,.json" onChange={(event) => viewer.open(event.target.files?.[0])} /></Field>
      {viewer.error && <p role="alert" className="text-[13px] text-danger">{viewer.error}</p>}
      {viewer.archive && (
        <div className="mt-3 flex flex-col gap-3">
          <SearchInput label="Search the file" value={viewer.search} onChange={viewer.setSearch} />
          <p className="text-[13px] text-muted">{viewer.total} of {viewer.archive.logs.length} entries{viewer.total > 500 ? ", newest 500 shown" : ""}</p>
          <div className="max-h-[32rem] overflow-y-auto"><ActivityList logs={viewer.shown} /></div>
        </div>
      )}
    </Card>
  );
}
