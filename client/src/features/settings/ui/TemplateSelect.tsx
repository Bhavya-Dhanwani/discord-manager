import { useServerData } from "@/shared/hooks/useServerData";

/** Picks one of the messages saved in the workspace. */
export function TemplateSelect({ label, value, onChange }: { label: string; value: string; onChange: (id: string) => void }) {
  const query = useServerData<{ templates: { _id: string; name: string }[] }>("/studio/templates");
  return (
    <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">No, use the fields below</option>
      {query.data?.templates.map((template) => <option key={template._id} value={template._id}>{template.name}</option>)}
    </select>
  );
}
