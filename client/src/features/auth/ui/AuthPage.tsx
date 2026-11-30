import { inviteToken } from "@/features/access/hooks/useInvite";
import { Button } from "@/shared/ui/Button";
import { Field } from "@/shared/ui/Field";
import { useAuthForm } from "../hooks/useAuthForm";

export function AuthPage() {
  const form = useAuthForm();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 px-4 py-10">
      <header>
        <h1 className="text-2xl font-semibold">Bot Manager</h1>
        <p className="text-muted">{form.creating ? "Create an account to manage your Discord bot." : "Sign in to manage your Discord bot."}</p>
      </header>
      {inviteToken() && <p className="rounded-lg border border-accent/40 bg-accent/10 px-4 py-3 text-sm">You have been invited. Sign in, or create an account, with the email the invite was sent to.</p>}
      <form onSubmit={form.submit} className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-5">
        {form.creating && (
          <Field label="Name">
            <input required minLength={3} autoComplete="name" value={form.values.name} onChange={(event) => form.set("name", event.target.value)} />
          </Field>
        )}
        <Field label="Email">
          <input type="email" required autoComplete="email" value={form.values.email} onChange={(event) => form.set("email", event.target.value)} />
        </Field>
        <Field label="Password" hint={form.creating ? "At least 8 characters." : undefined}>
          <input
            type="password"
            required
            minLength={form.creating ? 8 : undefined}
            maxLength={72}
            autoComplete={form.creating ? "new-password" : "current-password"}
            value={form.values.password}
            onChange={(event) => form.set("password", event.target.value)}
          />
        </Field>
        {form.error && <p role="alert" className="text-sm text-danger">{form.error}</p>}
        <Button type="submit" tone="primary" disabled={form.pending}>{form.creating ? "Create account" : "Sign in"}</Button>
      </form>
      <button type="button" onClick={form.toggle} className="text-sm text-muted underline underline-offset-4 hover:text-text">
        {form.creating ? "I already have an account" : "Create a new account"}
      </button>
    </main>
  );
}
