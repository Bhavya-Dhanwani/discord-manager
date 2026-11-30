import { useState } from "react";

const split = (text: string) => text.split("\n").map((line) => line.trim()).filter(Boolean);
const same = (a: string[], b: string[]) => a.length === b.length && a.every((item, index) => item === b[index]);

/** Keeps what is being typed, including blank lines, while reporting a clean list. */
export function useLines(value: string[], onChange: (value: string[]) => void) {
  const [text, setText] = useState(value.join("\n"));

  // replacing the text when the list changes from outside, such as discarding edits
  if (!same(split(text), value)) setText(value.join("\n"));

  return {
    text,
    type: (next: string) => {
      setText(next);
      onChange(split(next));
    },
  };
}
