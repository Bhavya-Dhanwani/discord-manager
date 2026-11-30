import type { FormQuestion } from "@/features/settings/api/config.types";

type Preset = Pick<FormQuestion, "pattern" | "patternMode" | "patternError">;

/** Ready made checks, so nobody has to write a pattern for the usual things. */
export const PRESETS: [name: string, check: Preset][] = [
  ["Email address", { pattern: "[^@\\s]+@[^@\\s]+\\.[^@\\s]+", patternMode: "whole", patternError: "needs an email address." }],
  ["Web link", { pattern: "https?://\\S+", patternMode: "whole", patternError: "needs a link starting with http:// or https://." }],
  ["Letters and spaces only", { pattern: "[A-Za-z ]+", patternMode: "whole", patternError: "can only have letters and spaces." }],
  ["Digits only", { pattern: "[0-9]+", patternMode: "whole", patternError: "can only have digits." }],
  ["Phone number", { pattern: "\\+?[0-9][0-9 -]{6,18}[0-9]", patternMode: "whole", patternError: "needs a phone number." }],
  ["Discord user ID", { pattern: "[0-9]{17,20}", patternMode: "whole", patternError: "needs a Discord user ID." }],
  ["No links allowed", { pattern: "https?://|discord\\.gg/", patternMode: "without", patternError: "cannot contain links." }],
];

/** The same checks the bot makes, for trying an answer here. Null when the pattern is not valid. */
export function tryAnswer(question: FormQuestion, value: string): string | null {
  const { minLength, maxLength, pattern, patternMode, ignoreCase, patternError } = question;
  if (!value) return question.required ? "needs an answer." : "";
  if (minLength && value.length < minLength) return `needs at least ${minLength} characters.`;
  if (maxLength && value.length > maxLength) return `can have at most ${maxLength} characters.`;
  if (!pattern) return "";
  try {
    const found = new RegExp(patternMode === "whole" ? `^(?:${pattern})$` : pattern, ignoreCase ? "i" : "").test(value);
    return found === (patternMode !== "without") ? "" : patternError || "is not in the expected format.";
  } catch {
    return null;
  }
}
