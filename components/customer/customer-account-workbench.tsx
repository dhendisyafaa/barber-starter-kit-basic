'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { ApiResponseError, customerQueryKeys, fetchApiData } from '@/lib/queries/api';
import { DEFAULT_CURRENCY, DEFAULT_LOCALE, formatMoney } from '@/lib/money';
import {
  DEFAULT_TIMEZONE,
  formatInTimeZone,
  normalizeTimeZone,
} from '@/lib/timezone';

type CustomerProfile = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
};

type ProfileResponse = {
  profile: { id: string; role: string };
  customer: CustomerProfile;
};

type Booking = {
  id: string;
  status: string;
  startsAt: string;
  createdAt: string;
  branch: { id: string; name: string; timezone: string };
  barber: { id: string; name: string };
  items: {
    id: string;
    serviceNameSnapshot: string;
    unitPriceMinorSnapshot: number;
    durationMinutesSnapshot: number;
  }[];
};

type Transaction = {
  id: string;
  status: string;
  totalAmountMinor: number;
  currency: string;
  createdAt: string;
  branch: { id: string; name: string; timezone: string };
  items: { nameSnapshot: string; quantity: number; unitPriceMinorSnapshot: number }[];
  payments: { method: string; status: string; amountMinor: number; currency: string }[];
};

const fieldClass = 'mt-1 w-full border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary';

function ProfileEditor({ profile }: { profile: CustomerProfile }) {
  const [name, setName] = useState(profile.name);
  const [email] = useState(profile.email ?? '');
  const [phone, setPhone] = useState(profile.phone ?? '');
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () =>
      fetchApiData<CustomerProfile>('/api/customer/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone }),
      }),
    onSuccess: async (customer) => {
      queryClient.setQueryData<ProfileResponse>(customerQueryKeys.profile, (previous) =>
        previous ? { ...previous, customer } : previous,
      );
      await queryClient.invalidateQueries({ queryKey: customerQueryKeys.profile });
    },
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    mutation.mutate();
  };

  return (
    <section className="border border-border bg-card">
      <h2 className="border-b border-border px-5 py-4 font-heading text-lg font-bold uppercase">Profil</h2>
      <form onSubmit={submit} className="grid gap-4 p-5 sm:grid-cols-2">
        <label className="text-xs font-bold uppercase text-muted-foreground">
          Nama
          <input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} className={fieldClass} />
        </label>
        <label className="text-xs font-bold uppercase text-muted-foreground">
          Nomor telepon
          <input type="tel" minLength={5} maxLength={20} value={phone} onChange={(event) => setPhone(event.target.value)} className={fieldClass} />
        </label>
        <label className="text-xs font-bold uppercase text-muted-foreground sm:col-span-2">
          Email akun Google
          <input type="email" maxLength={254} value={email} readOnly className={`${fieldClass} cursor-not-allowed opacity-70`} />
        </label>
        {mutation.error && (
          <p role="alert" className="text-sm text-destructive sm:col-span-2">{mutation.error.message}</p>
        )}
        {mutation.isSuccess && (
          <p role="status" className="text-sm text-success sm:col-span-2">Profil berhasil diperbarui.</p>
        )}
        <button
          type="submit"
          disabled={mutation.isPending}
          className="justify-self-start bg-primary text-primary-foreground px-5 py-3 text-xs font-bold uppercase tracking-wider disabled:opacity-60 sm:col-span-2"
        >
          {mutation.isPending ? 'Menyimpan…' : 'Simpan profil'}
        </button>
      </form>
    </section>
  );
}

function SectionLoading({ label }: { label: string }) {
  return <p role="status" className="p-5 text-sm text-muted-foreground">Memuat {label}…</p>;
}

function SectionError({ label, onRetry }: { label: string; onRetry: () => void }) {
  return (
    <div role="alert" className="p-5 text-sm text-destructive">
      {label} gagal dimuat.{" "}
      <button type="button" onClick={onRetry} className="underline">Coba lagi</button>
    </div>
  );
}

export function CustomerAccountWorkbench({
  currency = DEFAULT_CURRENCY,
  locale = DEFAULT_LOCALE,
}: {
  currency?: string;
  locale?: string;
}) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const profileQuery = useQuery({
    queryKey: customerQueryKeys.profile,
    queryFn: () => fetchApiData<ProfileResponse>('/api/customer/profile'),
  });
  const bookingsQuery = useQuery({
    queryKey: customerQueryKeys.bookings,
    queryFn: () => fetchApiData<Booking[]>('/api/customer/bookings?page=1&limit=100'),
    enabled: Boolean(profileQuery.data),
  });
  const transactionsQuery = useQuery({
    queryKey: customerQueryKeys.transactions,
    queryFn: () => fetchApiData<Transaction[]>('/api/customer/transactions?page=1&limit=100'),
    enabled: Boolean(profileQuery.data),
  });
  const logoutMutation = useMutation({
    mutationFn: () => fetchApiData<{ signedOut: boolean }>('/api/auth/logout', { method: 'POST' }),
    onSuccess: () => {
      queryClient.clear();
      router.replace('/login');
    },
  });

  if (profileQuery.isPending) {
    return <main id="main-content" className="mx-auto max-w-7xl px-4 py-16 text-sm text-muted-foreground sm:px-6 lg:px-8" role="status">Memuat akun…</main>;
  }
  if (profileQuery.error instanceof ApiResponseError &&
      (profileQuery.error.status === 401 || profileQuery.error.status === 403)) {
    return (
      <main id="main-content" className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <h1 className="font-heading text-3xl font-bold uppercase">Masuk untuk melihat akun</h1>
        <p className="mt-3 text-sm text-muted-foreground">Profil, booking, dan transaksi hanya dapat dilihat oleh pemilik akun.</p>
        <Link href="/login" className="mt-6 inline-block bg-primary text-primary-foreground px-6 py-3 text-xs font-bold uppercase">Masuk dengan Google</Link>
      </main>
    );
  }
  if (profileQuery.isError || !profileQuery.data) {
    return (
      <main id="main-content" className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <p role="alert" className="flex items-center justify-center gap-2 text-sm text-destructive">
          <AlertCircle className="h-4 w-4" />
          {profileQuery.error instanceof Error ? profileQuery.error.message : 'Profil akun tidak dapat dimuat.'}
        </p>
        <button type="button" onClick={() => void profileQuery.refetch()} className="mt-4 underline">Coba lagi</button>
      </main>
    );
  }

  const customer = profileQuery.data.customer;
  const bookings = bookingsQuery.data ?? [];
  const transactions = transactionsQuery.data ?? [];
  const hasBackgroundRefresh = [
    profileQuery,
    bookingsQuery,
    transactionsQuery,
  ].some((query) => query.isFetching && !query.isPending);

  return (
    <main id="main-content" className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-primary">Area pelanggan</p>
          <h1 className="mt-2 font-heading text-3xl font-extrabold uppercase sm:text-5xl">
            Halo, {customer.name}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">Data yang tampil hanya milik akun kamu.</p>
        </div>
        <button
          type="button"
          disabled={logoutMutation.isPending}
          onClick={() => logoutMutation.mutate()}
          className="border border-subtle px-4 py-2.5 text-xs font-bold uppercase hover:border-destructive"
        >
          {logoutMutation.isPending ? 'Keluar…' : 'Keluar'}
        </button>
      </header>
      {logoutMutation.error && <p role="alert" className="text-sm text-destructive">{logoutMutation.error.message}</p>}
      {hasBackgroundRefresh && (
        <p role="status" className="flex items-center gap-2 text-xs text-muted-foreground">
          <RefreshCw className="h-3.5 w-3.5 animate-spin" /> Memperbarui data akun…
        </p>
      )}
      <ProfileEditor profile={customer} />

      <section className="border border-border bg-card">
        <h2 className="border-b border-border px-5 py-4 font-heading text-lg font-bold uppercase">Riwayat booking</h2>
        {bookingsQuery.isPending ? <SectionLoading label="booking" /> : bookingsQuery.isError ? (
          <SectionError label="Booking" onRetry={() => void bookingsQuery.refetch()} />
        ) : bookings.length ? (
          <div className="divide-y divide-border">
            {bookings.map((booking) => (
              <article key={booking.id} className="grid gap-3 p-5 sm:grid-cols-3">
                <div>
                  <p className="font-bold">
                    {formatInTimeZone(
                      new Date(booking.startsAt),
                      normalizeTimeZone(booking.branch.timezone) ?? DEFAULT_TIMEZONE,
                      locale,
                      { dateStyle: 'medium', timeStyle: 'short' },
                    )}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">{booking.branch.name} · {booking.barber.name}</p>
                </div>
                <div className="text-sm text-muted-foreground">
                  {booking.items.map((item) => <p key={item.id}>{item.serviceNameSnapshot}</p>)}
                </div>
                <span className="text-xs font-bold uppercase text-primary">{booking.status}</span>
              </article>
            ))}
          </div>
        ) : <p className="p-5 text-sm text-muted-foreground">Belum ada booking. <Link href="/booking" className="underline">Buat booking</Link>.</p>}
      </section>

      <section className="border border-border bg-card">
        <h2 className="border-b border-border px-5 py-4 font-heading text-lg font-bold uppercase">Riwayat transaksi</h2>
        {transactionsQuery.isPending ? <SectionLoading label="transaksi" /> : transactionsQuery.isError ? (
          <SectionError label="Transaksi" onRetry={() => void transactionsQuery.refetch()} />
        ) : transactions.length ? (
          <div className="divide-y divide-border">
            {transactions.map((transaction) => (
              <article key={transaction.id} className="grid gap-3 p-5 sm:grid-cols-3">
                <div>
                  <p className="font-bold">
                    {formatMoney(
                      transaction.totalAmountMinor,
                      transaction.currency || currency,
                      locale,
                    )}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatInTimeZone(
                      new Date(transaction.createdAt),
                      normalizeTimeZone(transaction.branch.timezone) ?? DEFAULT_TIMEZONE,
                      locale,
                      { dateStyle: 'medium', timeStyle: 'short' },
                    )} · {transaction.branch.name}
                  </p>
                </div>
                <div className="text-sm text-muted-foreground">
                  {transaction.items.map((item, index) => <p key={`${item.nameSnapshot}-${index}`}>{item.quantity}× {item.nameSnapshot}</p>)}
                </div>
                <div>
                  <p className="text-xs font-bold uppercase text-primary">{transaction.status}</p>
                  {transaction.payments.map((payment, index) => (
                    <p key={`${payment.method}-${index}`} className="mt-1 text-xs text-muted-foreground">{payment.method} · {payment.status}</p>
                  ))}
                </div>
              </article>
            ))}
          </div>
        ) : <p className="p-5 text-sm text-muted-foreground">Belum ada transaksi.</p>}
      </section>
    </main>
  );
}
