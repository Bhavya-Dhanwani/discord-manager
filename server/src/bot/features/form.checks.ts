// Importing modules
import { runInNewContext } from "node:vm";
import type { FormQuestion } from "../../shared/schemas/forms.schema.js";

// the longest a pattern may run; a badly written one could otherwise freeze the whole bot
const LIMIT_MS = 100;

// whether the pattern is found in the text, or null when it took too long to say
function found(pattern: string, flags: string, text: string): boolean | null {
    try {
        return runInNewContext("new RegExp(pattern, flags).test(text)", { pattern, flags, text }, { timeout: LIMIT_MS }) as boolean;
    } catch {
        return null;
    }
}

/** What is wrong with a written answer, or nothing. An empty optional answer is not checked. */
function problemWith(question: FormQuestion, value: string): string | null {
    if (!value) return question.required ? "needs an answer." : null;
    const { minLength, maxLength, pattern, patternMode, ignoreCase, patternError } = question;
    if (minLength && value.length < minLength) return `needs at least ${minLength} characters.`;
    if (maxLength && value.length > maxLength) return `can have at most ${maxLength} characters.`;
    if (!pattern) return null;
    const result = found(patternMode === "whole" ? `^(?:${pattern})$` : pattern, ignoreCase ? "i" : "", value);
    if (result === null) return "could not be checked. Tell the staff.";
    if (result !== (patternMode !== "without")) return patternError || "is not in the expected format.";
    return null;
}

export { found, problemWith };
