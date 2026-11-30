import { useState } from "react";
import type { FormQuestion } from "@/features/settings/api/config.types";
import { Check } from "@/shared/ui/Check";
import { Field } from "@/shared/ui/Field";
import { PRESETS, tryAnswer } from "../state/checks";

/** Rules a written answer has to pass, with a box to try one out. */
export function AnswerCheck({ value, onChange }: { value: FormQuestion; onChange: (change: Partial<FormQuestion>) => void }) {
  const [sample, setSample] = useState("");
  const result = sample ? tryAnswer(value, sample) : undefined;
  const length = (label: string, key: "minLength" | "maxLength") => (
    <Field label={label}>
      <input type="number" min={0} max={value.type === "long" ? 1000 : 200} value={value[key]} onChange={(event) => onChange({ [key]: Math.max(0, Math.trunc(Number(event.target.value))) })} />
    </Field>
  );

  return (
    <details>
      <summary className="cursor-pointer text-[13px] font-medium text-accent">Check the answer{value.pattern || value.minLength || value.maxLength ? " (on)" : ""}</summary>
      <div className="mt-3 flex flex-col gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          {length("Fewest characters (0 for any)", "minLength")}
          {length("Most characters (0 for the usual limit)", "maxLength")}
        </div>
        <Field label="Start from a ready made check">
          <select value="" onChange={(event) => { const preset = PRESETS.find(([name]) => name === event.target.value); if (preset) onChange(preset[1]); }}>
            <option value="">Choose one…</option>
            {PRESETS.map(([name]) => <option key={name} value={name}>{name}</option>)}
          </select>
        </Field>
        <Field label="Pattern (regular expression, without slashes)"><input maxLength={300} spellCheck={false} className="font-mono" value={value.pattern} onChange={(event) => onChange({ pattern: event.target.value })} /></Field>
        {value.pattern && (
          <>
            <Field label="The answer">
              <select value={value.patternMode} onChange={(event) => onChange({ patternMode: event.target.value as FormQuestion["patternMode"] })}>
                <option value="whole">Must match the pattern from start to end</option>
                <option value="part">Must contain a match somewhere</option>
                <option value="without">Must not contain a match</option>
              </select>
            </Field>
            <Check label="Ignore capital letters" checked={value.ignoreCase} onChange={(ignoreCase) => onChange({ ignoreCase })} />
            <Field label="Message when it fails, shown after the question"><input maxLength={150} placeholder="is not in the expected format." value={value.patternError} onChange={(event) => onChange({ patternError: event.target.value })} /></Field>
          </>
        )}
        <Field label="Try an answer"><input value={sample} onChange={(event) => setSample(event.target.value)} /></Field>
        {result !== undefined && (
          <p role="status" className={`text-[13px] ${result === "" ? "text-ok" : "text-danger"}`}>
            {result === null ? "The pattern is not a valid regular expression." : result === "" ? "This answer passes." : `Refused: “${value.label}” ${result}`}
          </p>
        )}
      </div>
    </details>
  );
}
