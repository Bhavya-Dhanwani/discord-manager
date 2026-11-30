import { Download, Trash2 } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { useArchive } from "../hooks/useArchive";

const size = (bytes: number) => (bytes < 1_048_576 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / 1_048_576).toFixed(1)} MB`);

export function ArchiveCard({ canClear }: { canClear: boolean }) {
  const archive = useArchive();
  const stored = archive.storage.data;

  return (
    <Card title="Save and clear" hint={stored ? `${stored.count} entries use about ${size(stored.bytes)} of the database.` : "Export the log to a file, then clear it to free space."}>
      <div className="flex flex-wrap gap-2">
        <Button disabled={archive.pending} onClick={() => archive.download("html")}><Download size={14} /> Export as a page (HTML)</Button>
        <Button disabled={archive.pending} onClick={() => archive.download("json")}><Download size={14} /> Export as JSON</Button>
        {canClear && archive.exported && <Button tone="danger" disabled={archive.pending} onClick={archive.clear}><Trash2 size={14} /> Delete the exported entries</Button>}
      </div>
      {archive.exported?.more && <p className="text-[13px] text-muted">The file holds the oldest {archive.exported.count} entries. Delete them, then export again for the rest.</p>}
      {archive.error && <p role="alert" className="text-[13px] text-danger">{archive.error}</p>}
    </Card>
  );
}
