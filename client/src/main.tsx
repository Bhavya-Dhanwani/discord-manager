import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AuthProvider } from "@/features/auth/state/AuthContext";
import { toastStore } from "@/shared/utils/toast";
import App from "./App";
import "@fontsource-variable/inter";
import "./index.css";

// every change reports its result, unless the screen shows the error itself
const queryClient = new QueryClient({
  mutationCache: new MutationCache({
    onSuccess: (result, _, __, mutation) => {
      const message = (result as { message?: string } | undefined)?.message;
      if (!mutation.meta?.silent && message) toastStore.show(message);
    },
    onError: (error, _, __, mutation) => {
      if (!mutation.meta?.silent) toastStore.show(error.message, true);
    },
  }),
  defaultOptions: { queries: { retry: 1, staleTime: 10_000 } },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);
