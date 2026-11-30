export interface Question {
  text: string;
  /** The label of the button that goes ahead. */
  action: string;
  danger: boolean;
  /** Present when an answer has to be typed; holds the starting value. */
  value?: string;
  answer: (result: string | null) => void;
}

let current: Question | null = null;
const listeners = new Set<() => void>();

const publish = (next: Question | null) => {
  current = next;
  listeners.forEach((listener) => listener());
};

const ask = (question: Omit<Question, "answer">) => new Promise<string | null>((resolve) => {
  current?.answer(null);
  publish({ ...question, answer: (result) => { publish(null); resolve(result); } });
});

// in-page replacements for window.confirm and window.prompt, which embedded browsers silently refuse
export const dialogStore = {
  get: () => current,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
};

export const askConfirm = async (text: string, action = "Delete", danger = true) => (await ask({ text, action, danger })) !== null;
export const askText = (text: string, value: string, action = "Save") => ask({ text, value, action, danger: false });
