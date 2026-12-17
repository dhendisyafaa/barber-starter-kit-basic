'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

const fieldClass =
  'mt-2 w-full rounded-[2px] border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none transition-colors placeholder:text-subtle focus:border-primary focus:bg-card';

export function AdminLoginForm() {
  const router = useRouter();
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage('');
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get('email') ?? '').trim();
    const password = String(formData.get('password') ?? '');

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setErrorMessage('Invalid email or password.');
        return;
      }

      router.replace('/admin');
      router.refresh();
    } catch {
      setErrorMessage('Could not connect to the authentication service. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="w-full space-y-5">
      <label className="block text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
        Admin email
        <input
          required
          autoComplete="username"
          name="email"
          type="email"
          placeholder="admin@example.com"
          className={fieldClass}
        />
      </label>
      <label className="block text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
        Password
        <input
          required
          autoComplete="current-password"
          name="password"
          type="password"
          placeholder="••••••••"
          className={fieldClass}
        />
      </label>
      {errorMessage ? (
        <p
          role="alert"
          className="rounded-[2px] border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {errorMessage}
        </p>
      ) : null}
      <button
        disabled={isSubmitting}
        type="submit"
        className="w-full rounded-[2px] bg-primary px-4 py-3.5 text-[11px] font-bold uppercase tracking-[0.14em] text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-wait disabled:opacity-60"
      >
        {isSubmitting ? 'Signing in...' : 'Sign in'}
      </button>
    </form>
  );
}
