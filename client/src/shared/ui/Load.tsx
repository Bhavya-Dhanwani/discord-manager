import type { ReactNode } from "react";

interface Props<T> {
  query: { data: T | undefined; error: Error | null };
  children: (data: T) => ReactNode;
}

/** Shows loading and error states, then renders the data. */
export function Load<T>({ query, children }: Props<T>) {
  if (query.data !== undefined) return children(query.data);
  if (query.error) return <p role="alert" className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-danger">{query.error.message}</p>;
  return (
    <div role="status" aria-label="Loading" className="flex animate-pulse flex-col gap-3 py-2 motion-reduce:animate-none">
      <span className="h-5 w-1/3 rounded bg-raised" />
      <span className="h-16 rounded-xl bg-raised" />
      <span className="h-16 rounded-xl bg-raised" />
    </div>
  );
}
