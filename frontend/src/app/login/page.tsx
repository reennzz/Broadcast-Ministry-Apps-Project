"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { errorMessage, useAuth } from "@/components/auth-provider";
import { Button, Field, Notice, inputClass } from "@/components/ui";

function LoginForm() {
  const auth = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rawNext = searchParams.get("next");
  const nextPath = rawNext && rawNext.startsWith("/") ? rawNext : "/";

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await auth.login(username, password);
      router.push(nextPath);
    } catch (err: unknown) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-line bg-card p-6">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted">
        Akses Pengurus
      </p>
      <h1 className="mt-1 font-display text-2xl text-ink">Masuk Admin</h1>
      <p className="mt-1 text-sm text-muted">
        Masuk untuk mengubah jadwal, anggota, dan katalog gear.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        {error && <Notice>{error}</Notice>}

        <Field label="Nama Pengguna">
          <input
            type="text"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            required
            autoComplete="username"
            className={inputClass}
          />
        </Field>

        <Field label="Kata Sandi">
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            autoComplete="current-password"
            className={inputClass}
          />
        </Field>

        <Button type="submit" disabled={submitting} className="w-full">
          {submitting ? "Memproses..." : "Masuk"}
        </Button>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md rounded-2xl border border-line bg-card p-6 text-sm text-muted">
          Memuat form masuk...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
