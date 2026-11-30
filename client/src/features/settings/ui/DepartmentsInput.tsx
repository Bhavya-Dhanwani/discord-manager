import type { RoleOption } from "@/shared/api/server.api";
import { Button } from "@/shared/ui/Button";
import type { Department } from "../api/config.types";
import { DepartmentCard } from "./DepartmentCard";

interface Props {
  roles: RoleOption[];
  value: Department[];
  onChange: (value: Department[]) => void;
}

export function DepartmentsInput({ roles, value, onChange }: Props) {
  const available = roles.filter((role) => role.assignable);

  return (
    <div className="flex flex-col gap-3">
      {value.map((department, index) => (
        <DepartmentCard
          key={index}
          roles={available}
          value={department}
          onChange={(next) => onChange(value.map((item, position) => (position === index ? next : item)))}
          onRemove={() => onChange(value.filter((_, position) => position !== index))}
        />
      ))}
      <Button
        className="self-start"
        disabled={!available.length}
        onClick={() => onChange([...value, { name: "New department", roleIds: [available[0].id], pointsPerRank: 100, baseRoleId: "" }])}
      >
        Add department
      </Button>
    </div>
  );
}
