export interface Toast {
  id: number;
  text: string;
  failed: boolean;
}

let toasts: Toast[] = [];
let nextId = 0;
const listeners = new Set<() => void>();

const publish = (next: Toast[]) => {
  toasts = next;
  listeners.forEach((listener) => listener());
};

export const toastStore = {
  get: () => toasts,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
  show(text: string, failed = false) {
    const id = ++nextId;
    publish([...toasts, { id, text, failed }]);
    setTimeout(() => publish(toasts.filter((toast) => toast.id !== id)), failed ? 7000 : 3500);
  },
};
