"use client";

import Image from "next/image";
import { useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AdminSidebar } from "./admin-sidebar";
import { adminQueryKeys, fetchAdminData } from "@/lib/admin/queries";

type PaymentOption = {
  id: string;
  method: "CASH" | "BANK_TRANSFER" | "QRIS";
  label: string;
  bankName: string | null;
  accountNumber: string | null;
  accountHolder: string | null;
  instructions: string | null;
  qrImageUrl: string | null;
  isActive: boolean;
  sortOrder: number;
};

type OptionForm = {
  method: PaymentOption["method"];
  label: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  instructions: string;
  sortOrder: string;
  isActive: boolean;
};

const EMPTY_FORM: OptionForm = {
  method: "BANK_TRANSFER",
  label: "",
  bankName: "",
  accountNumber: "",
  accountHolder: "",
  instructions: "",
  sortOrder: "0",
  isActive: true,
};

const labelClass =
  "block space-y-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground";
const controlClass =
  "block w-full rounded-[2px] border border-border bg-background px-3 py-2.5 text-sm font-normal normal-case tracking-normal text-foreground outline-none transition-colors placeholder:text-subtle focus:border-primary focus:bg-card";

function optionFormData(form: OptionForm, qrImage: File | null) {
  const data = new FormData();
  for (const [key, value] of Object.entries(form)) {
    data.append(key, String(value));
  }
  if (qrImage) data.append("qrImage", qrImage);
  return data;
}

function PageFrame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background font-sans text-foreground antialiased">
      <AdminSidebar activeTab="payment-options" />
      <main id="main-content" className="min-h-screen min-w-0 pl-0 lg:pl-72">
        <header className="sticky top-0 z-30 flex min-h-16 items-center border-b border-border bg-card pl-14 pr-4 sm:px-6 sm:pl-16 lg:pl-8">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Admin <span className="mx-2 text-subtle">/</span>
            <span className="text-foreground">Payment Options</span>
          </div>
        </header>
        <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6 lg:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}

export function AdminPaymentOptionsWorkbench() {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<OptionForm>(EMPTY_FORM);
  const [qrImage, setQrImage] = useState<File | null>(null);
  const [formError, setFormError] = useState("");

  const optionsQuery = useQuery({
    queryKey: adminQueryKeys.paymentOptions.all,
    queryFn: () => fetchAdminData<PaymentOption[]>("/api/admin/payment-options"),
  });
  const currentEditingOption = optionsQuery.data?.find((option) => option.id === editingId);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(
        editingId
          ? `/api/admin/payment-options/${encodeURIComponent(editingId)}`
          : "/api/admin/payment-options",
        {
          method: editingId ? "PATCH" : "POST",
          body: optionFormData(form, qrImage),
        },
      );
      return fetchAdminDataFromResponse(response);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: adminQueryKeys.paymentOptions.all });
      setEditingId(null);
      setForm(EMPTY_FORM);
      setQrImage(null);
      setFormError("");
    },
    onError: (error) => setFormError(error.message),
  });

  const toggleMutation = useMutation({
    mutationFn: async (option: PaymentOption) => {
      const updatedForm: OptionForm = {
        method: option.method,
        label: option.label,
        bankName: option.bankName ?? "",
        accountNumber: option.accountNumber ?? "",
        accountHolder: option.accountHolder ?? "",
        instructions: option.instructions ?? "",
        sortOrder: String(option.sortOrder),
        isActive: !option.isActive,
      };
      const response = await fetch(`/api/admin/payment-options/${encodeURIComponent(option.id)}`, {
        method: "PATCH",
        body: optionFormData(updatedForm, null),
      });
      return fetchAdminDataFromResponse(response);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminQueryKeys.paymentOptions.all }),
  });

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setQrImage(null);
    setFormError("");
  };

  const editOption = (option: PaymentOption) => {
    setEditingId(option.id);
    setForm({
      method: option.method,
      label: option.label,
      bankName: option.bankName ?? "",
      accountNumber: option.accountNumber ?? "",
      accountHolder: option.accountHolder ?? "",
      instructions: option.instructions ?? "",
      sortOrder: String(option.sortOrder),
      isActive: option.isActive,
    });
    setQrImage(null);
    setFormError("");
  };

  const submitForm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");
    saveMutation.mutate();
  };

  return (
    <PageFrame>
      <section className="rounded-[2px] border border-border bg-card p-5 sm:p-6">
        <div className="border-b border-border pb-5">
          <p className="eyebrow text-accent-ink">Payment Configuration</p>
          <h1 className="mt-2 font-heading text-3xl font-medium leading-tight text-foreground sm:text-4xl">
            Payment methods
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            Manage cash payments, bank transfers, and QRIS for all branches. Inactive options stay saved for payment history.
          </p>
        </div>
        <form onSubmit={submitForm} className="mt-5 grid gap-4 md:grid-cols-2">
          <label className={labelClass}>
            Method
            <select
              value={form.method}
              onChange={(event) => {
                setForm({ ...form, method: event.target.value as PaymentOption["method"] });
                setQrImage(null);
              }}
              className={controlClass}
            >
              <option value="CASH">Cash</option>
              <option value="BANK_TRANSFER">Bank transfer</option>
              <option value="QRIS">QRIS</option>
            </select>
          </label>
          <label className={labelClass}>
            Label
            <input
              required
              maxLength={100}
              value={form.label}
              onChange={(event) => setForm({ ...form, label: event.target.value })}
              placeholder={
                form.method === "CASH"
                  ? "Example: Pay cash at the branch"
                  : form.method === "QRIS"
                    ? "Example: Business QRIS"
                    : "Example: Bank transfer"
              }
              className={controlClass}
            />
          </label>
          {form.method === "BANK_TRANSFER" ? (
            <>
              <label className={labelClass}>
                Bank name
                <input required value={form.bankName} onChange={(event) => setForm({ ...form, bankName: event.target.value })} className={controlClass} />
              </label>
              <label className={labelClass}>
                Account number
                <input required value={form.accountNumber} onChange={(event) => setForm({ ...form, accountNumber: event.target.value })} className={controlClass} />
              </label>
              <label className={`${labelClass} md:col-span-2`}>
                Account holder
                <input required value={form.accountHolder} onChange={(event) => setForm({ ...form, accountHolder: event.target.value })} className={controlClass} />
              </label>
            </>
          ) : form.method === "QRIS" ? (
            <label className={`${labelClass} md:col-span-2`}>
              QRIS image {editingId ? "(upload to replace)" : ""}
              <input
                key={`${editingId ?? "new"}-${form.method}`}
                required={!editingId || !currentEditingOption?.qrImageUrl}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => setQrImage(event.target.files?.[0] ?? null)}
                className="block w-full cursor-pointer rounded-[2px] border border-border bg-background text-sm text-foreground file:mr-3 file:border-0 file:border-r file:border-border file:bg-transparent file:px-3 file:py-2.5 file:text-[11px] file:font-bold file:uppercase file:tracking-[0.1em] file:text-foreground hover:border-primary"
              />
              <span className="block normal-case tracking-normal text-muted-foreground">JPEG, PNG, or WebP, maximum 5 MB.</span>
            </label>
          ) : (
            <p className="rounded-[2px] border border-border bg-background p-4 text-sm text-muted-foreground md:col-span-2">
              The booking will be confirmed immediately. Customers pay cash at the branch when the service is completed.
            </p>
          )}
          <label className={`${labelClass} md:col-span-2`}>
            Instructions (optional)
            <textarea
              maxLength={500}
              rows={3}
              value={form.instructions}
              onChange={(event) => setForm({ ...form, instructions: event.target.value })}
              className={`${controlClass} resize-y`}
            />
          </label>
          <label className={labelClass}>
            Display order
            <input
              type="number"
              min={0}
              max={10000}
              value={form.sortOrder}
              onChange={(event) => setForm({ ...form, sortOrder: event.target.value })}
              className={controlClass}
            />
          </label>
          <label className="flex items-center gap-2.5 self-end pb-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(event) => setForm({ ...form, isActive: event.target.checked })}
              className="h-4 w-4 accent-[var(--primary)]"
            />
            Show to customers
          </label>
          {formError && (
            <p role="alert" className="rounded-[2px] border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive md:col-span-2">
              {formError}
            </p>
          )}
          <div className="flex flex-wrap gap-2 border-t border-border pt-4 md:col-span-2">
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="rounded-[2px] bg-primary px-5 py-3 text-[11px] font-bold uppercase tracking-[0.12em] text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-50"
            >
              {saveMutation.isPending ? "Saving…" : editingId ? "Save changes" : "Add method"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-[2px] border border-border px-5 py-3 text-[11px] font-bold uppercase tracking-[0.12em] text-foreground transition-colors hover:border-primary hover:bg-hover"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="space-y-4">
        <h2 className="font-heading text-2xl font-medium text-foreground">
          Saved payment methods
        </h2>
        {optionsQuery.isPending ? (
          <p role="status" className="rounded-[2px] border border-border bg-card p-4 text-sm text-muted-foreground">
            Loading payment methods…
          </p>
        ) : optionsQuery.isError ? (
          <p role="alert" className="rounded-[2px] border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
            Failed to load payment options: {optionsQuery.error.message}
          </p>
        ) : optionsQuery.data.length === 0 ? (
          <p className="rounded-[2px] border border-border bg-card p-4 text-sm text-muted-foreground">
            No payment methods yet.
          </p>
        ) : (
          optionsQuery.data.map((option) => (
            <article
              key={option.id}
              className="flex flex-col gap-4 rounded-[2px] border border-border bg-card p-4 transition-colors hover:border-primary/50 sm:flex-row sm:items-center sm:p-5"
            >
              {option.qrImageUrl && (
                <Image
                  src={option.qrImageUrl}
                  alt={`QR code for ${option.label}`}
                  width={80}
                  height={80}
                  unoptimized
                  className="h-20 w-20 shrink-0 rounded-[2px] border border-border bg-white object-contain p-1"
                />
              )}
              <div className="min-w-0 flex-1 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="font-semibold text-foreground">{option.label}</strong>
                  <span className="rounded-[2px] border border-border bg-background px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
                    {option.method === "CASH" ? "Cash" : option.method === "QRIS" ? "QRIS" : "Bank transfer"}
                  </span>
                  <span
                    className={`rounded-[2px] px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.1em] ${
                      option.isActive
                        ? "border border-success/40 bg-success/10 text-success"
                        : "border border-border bg-muted text-subtle-foreground"
                    }`}
                  >
                    {option.isActive ? "Active" : "Inactive"}
                  </span>
                </div>
                {option.method === "BANK_TRANSFER" && (
                  <p className="mt-1.5 text-muted-foreground">
                    {option.bankName} · <span className="font-mono">{option.accountNumber}</span> · Account holder: {option.accountHolder}
                  </p>
                )}
                {option.method === "QRIS" && !option.qrImageUrl && (
                  <p role="alert" className="mt-1.5 text-destructive">
                    QRIS image not found. Edit this option and upload the image again.
                  </p>
                )}
                {option.instructions && (
                  <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
                    {option.instructions}
                  </p>
                )}
                <p className="mt-1.5 text-xs text-muted-foreground">Order: {option.sortOrder}</p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => editOption(option)}
                  className="rounded-[2px] border border-border px-3 py-2 text-[11px] font-bold uppercase tracking-[0.1em] text-foreground transition-colors hover:border-primary hover:bg-hover"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => toggleMutation.mutate(option)}
                  disabled={toggleMutation.isPending}
                  className="rounded-[2px] border border-border px-3 py-2 text-[11px] font-bold uppercase tracking-[0.1em] text-foreground transition-colors hover:border-primary hover:bg-hover disabled:opacity-50"
                >
                  {option.isActive ? "Deactivate" : "Activate"}
                </button>
              </div>
            </article>
          ))
        )}
        {toggleMutation.isError && (
          <p role="alert" className="rounded-[2px] border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
            {toggleMutation.error.message}
          </p>
        )}
      </section>
    </PageFrame>
  );
}

async function fetchAdminDataFromResponse(response: Response) {
  const body = await response.json().catch(() => null) as
    | { data: unknown; error?: { message?: string } }
    | { error?: { message?: string } }
    | null;
  if (!response.ok) throw new Error(body?.error?.message || `Request failed (${response.status})`);
  if (!body || !("data" in body)) throw new Error("Server returned an invalid response.");
  return body.data;
}
