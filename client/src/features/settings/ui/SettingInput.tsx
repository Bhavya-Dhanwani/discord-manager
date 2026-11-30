import type { Overview } from "@/shared/api/server.api";
import { ChannelSelect } from "@/shared/ui/ChannelSelect";
import { Check } from "@/shared/ui/Check";
import { MultiPick } from "@/shared/ui/MultiPick";
import type { Form, RuleSection, ClockChannel, ProfileQuestion, CustomCommand, Department, Pair, Question, RoleReward, SectionValue } from "../api/config.types";
import type { FieldSpec } from "../state/fields";
import { Choices } from "./Choices";
import { ClockChannelsInput } from "./ClockChannelsInput";
import { RuleSectionsInput } from "./RuleSectionsInput";
import { ProfileQuestionsInput } from "./ProfileQuestionsInput";
import { TemplateSelect } from "./TemplateSelect";
import { CommandsInput } from "./CommandsInput";
import { DepartmentsInput } from "./DepartmentsInput";
import { LinesInput } from "./LinesInput";
import { PairsInput } from "./PairsInput";
import { QuestionsInput } from "./QuestionsInput";
import { RewardsInput } from "./RewardsInput";
import { Stepper } from "./Stepper";
import { ImageInput } from "@/features/pictures/ui/ImageInput";
import { FormsInput } from "@/features/forms/ui/FormsInput";

interface Props {
  field: FieldSpec;
  value: SectionValue;
  overview: Overview;
  onChange: (value: SectionValue) => void;
}

const CHANNEL_KINDS = { textChannel: "text", voiceChannel: "voice", category: "category" } as const;
// these need the full width, so their control sits under the explanation
const WIDE = ["roles", "channels", "rewards", "pairs", "departments", "lines", "select", "textarea", "giveRoles", "questions", "commands", "profileQuestions", "ruleSections", "clockChannels", "image", "forms"];

export function SettingInput({ field, value, overview, onChange }: Props) {
  const { kind, label, hint } = field;

  if (kind === "toggle") return <Check label={label} hint={hint} checked={Boolean(value)} onChange={onChange} />;

  const wide = WIDE.includes(kind);
  return (
    <fieldset className={`flex gap-3 py-3 ${wide ? "flex-col" : "flex-col sm:flex-row sm:items-center sm:justify-between sm:gap-6"}`}>
      <legend className="sr-only">{label}</legend>
      <div className="min-w-0">
        <p aria-hidden className="font-medium">{label}</p>
        {hint && <p className="text-[13px] text-muted">{hint}</p>}
      </div>
      <div className={wide ? "" : "w-full shrink-0 sm:w-64"}>
        {kind === "number" && <Stepper label={label} value={value as number} min={field.min!} max={field.max!} onChange={onChange} />}
        {kind === "text" && <input aria-label={label} required maxLength={80} value={value as string} onChange={(event) => onChange(event.target.value)} />}
        {kind === "textarea" && <textarea aria-label={label} rows={4} maxLength={field.max} value={value as string} onChange={(event) => onChange(event.target.value)} />}
        {kind === "giveRoles" && <MultiPick items={overview.roles.filter((role) => role.assignable)} selected={value as string[]} onChange={onChange} />}
        {kind === "questions" && <QuestionsInput roles={overview.roles} value={value as Question[]} onChange={onChange} />}
        {kind === "commands" && <CommandsInput overview={overview} value={value as CustomCommand[]} onChange={onChange} />}
        {kind === "optionalText" && <input aria-label={label} maxLength={field.max} value={value as string} onChange={(event) => onChange(event.target.value)} />}
        {kind === "color" && <input type="color" aria-label={label} value={value as string} onChange={(event) => onChange(event.target.value)} />}
        {kind === "template" && <TemplateSelect label={label} value={value as string} onChange={onChange} />}
        {kind === "profileQuestions" && <ProfileQuestionsInput value={value as ProfileQuestion[]} onChange={onChange} />}
        {kind === "image" && <ImageInput label={label} value={value as string} onChange={onChange} />}
        {kind === "forms" && <FormsInput overview={overview} value={value as Form[]} onChange={onChange} />}
        {kind === "ruleSections" && <RuleSectionsInput value={value as RuleSection[]} onChange={onChange} />}
        {kind === "clockChannels" && <ClockChannelsInput channels={overview.channels} value={value as ClockChannel[]} onChange={onChange} />}
        {kind === "lines" && <LinesInput label={label} value={value as string[]} onChange={onChange} />}
        {kind === "select" && <Choices label={label} choices={field.choices!} value={value as string} onChange={onChange} />}
        {kind === "role" && (
          <select aria-label={label} value={value as string} onChange={(event) => onChange(event.target.value)}>
            <option value="">None</option>
            {overview.roles.filter((role) => role.assignable).map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
          </select>
        )}
        {(kind === "textChannel" || kind === "voiceChannel" || kind === "category") && (
          <ChannelSelect label={label} channels={overview.channels} kind={CHANNEL_KINDS[kind]} value={value as string} onChange={onChange} />
        )}
        {kind === "forumChannel" && (
          // a server without forums uses a text channel, so both are offered
          <ChannelSelect label={label} channels={overview.channels.filter((channel) => channel.type === "forum" || channel.type === "text").map((channel) => ({ ...channel, type: "forum" as const }))} kind="forum" value={value as string} onChange={onChange} />
        )}
        {kind === "roles" && <MultiPick items={overview.roles} selected={value as string[]} onChange={onChange} />}
        {kind === "channels" && <MultiPick items={overview.channels.filter((channel) => channel.type === "text")} selected={value as string[]} onChange={onChange} />}
        {kind === "rewards" && <RewardsInput roles={overview.roles} value={value as RoleReward[]} onChange={onChange} />}
        {kind === "pairs" && <PairsInput value={value as Pair[]} nameLabel={field.columns![0]} valueLabel={field.columns![1]} onChange={onChange} />}
        {kind === "departments" && <DepartmentsInput roles={overview.roles} value={value as Department[]} onChange={onChange} />}
      </div>
    </fieldset>
  );
}
