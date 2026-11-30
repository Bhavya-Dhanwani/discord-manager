import { Trash2 } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Empty } from "@/shared/ui/Empty";
import type { Composer } from "../hooks/useComposer";

export function TemplateList({ composer }: { composer: Composer }) {
  return (
    <Card title="Saved messages">
      {composer.templates.length === 0 ? <Empty text="Save a design to use it again." /> : (
        <ul className="flex flex-wrap gap-2">
          {composer.templates.map((template) => (
            <li key={template._id} className="flex items-center rounded-lg bg-raised ring-1 ring-inset ring-line">
              <button type="button" onClick={() => composer.load(template.message)} className="px-3 py-1.5 font-medium hover:text-accent-text">{template.name}</button>
              <Button small tone="ghost" aria-label={`Delete saved message ${template.name}`} onClick={() => composer.forget(template._id)}><Trash2 size={13} /></Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
