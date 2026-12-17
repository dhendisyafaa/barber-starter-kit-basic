"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Clock3, Upload, X } from "lucide-react";
import { fetchApiData, publicQueryKeys } from "@/lib/queries/api";
import { DEFAULT_CURRENCY, DEFAULT_LOCALE, formatMoney } from "@/lib/money";

interface SoftLockModalProps {
  currency?: string;
  locale?: string;
  isOpen: boolean;
  onClose: () => void;
  branchName: string;
  datetimeLabel: string;
  totalPrice: number;
  ticketCode: string;
  bookingId: string;
  holdExpiresAt: string;
  guestAccessToken?: string;
}

type PaymentProofResponse = {
  bookingId: string;
  bookingStatus: string;
  paymentId: string;
};

type PaymentOption = {
  id: string;
  method: "CASH" | "BANK_TRANSFER" | "QRIS";
  label: string;
  bankName: string | null;
  accountNumber: string | null;
  accountHolder: string | null;
  instructions: string | null;
  qrImageUrl: string | null;
};

type CashPaymentResponse = {
  bookingId: string;
  bookingStatus: string;
  paymentId: string;
};

import {
  PAYMENT_PROOF_MAX_MB,
  validatePaymentProofFileMetadata,
} from "@/lib/uploads/payment-proof";

export function SoftLockModal({
  currency = DEFAULT_CURRENCY,
  locale = DEFAULT_LOCALE,
  isOpen,
  onClose,
  branchName,
  datetimeLabel,
  totalPrice,
  ticketCode,
  bookingId,
  holdExpiresAt,
  guestAccessToken,
}: SoftLockModalProps) {
  const [selectedFile, setSelectedFile] = useState<{
    bookingId: string;
    file: File;
  } | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [fileError, setFileError] = useState<{
    bookingId: string;
    message: string;
  } | null>(null);
  const [selectedPaymentOption, setSelectedPaymentOption] = useState<{
    bookingId: string;
    id: string;
  } | null>(null);
  const queryClient = useQueryClient();
  const dialogRef = useRef<HTMLElement | null>(null);
  const paymentOptionsQuery = useQuery({
    queryKey: publicQueryKeys.paymentOptions,
    queryFn: () => fetchApiData<PaymentOption[]>("/api/public/payment-options"),
    enabled: isOpen,
    staleTime: 5 * 60 * 1000,
  });
  const paymentMutation = useMutation({
    mutationFn: async ({
      bookingId: targetBookingId,
      proof,
      paymentOptionId,
      accessToken,
    }: {
      bookingId: string;
      proof: File;
      paymentOptionId: string;
      accessToken?: string;
    }) => {
      const body = new FormData();
      body.append("proof", proof);
      body.append("paymentOptionId", paymentOptionId);
      return fetchApiData<PaymentProofResponse>(
        `/api/public/bookings/${encodeURIComponent(targetBookingId)}/payment-proof`,
        {
          method: "POST",
          ...(accessToken
            ? { headers: { "X-Booking-Access-Token": accessToken } }
            : {}),
          body,
        },
      );
    },
    onError: () =>
      queryClient.invalidateQueries({
        queryKey: publicQueryKeys.paymentOptions,
      }),
  });
  const cashPaymentMutation = useMutation({
    mutationFn: async ({
      bookingId: targetBookingId,
      paymentOptionId: targetPaymentOptionId,
      accessToken,
    }: {
      bookingId: string;
      paymentOptionId: string;
      accessToken?: string;
    }) =>
      fetchApiData<CashPaymentResponse>(
        `/api/public/bookings/${encodeURIComponent(targetBookingId)}/cash-payment`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(accessToken
              ? { "X-Booking-Access-Token": accessToken }
              : {}),
          },
          body: JSON.stringify({ paymentOptionId: targetPaymentOptionId }),
        },
      ),
  });

  useEffect(() => {
    if (!isOpen) return;
    const updateCountdown = () => {
      const remaining = Math.max(
        0,
        Math.ceil((new Date(holdExpiresAt).getTime() - Date.now()) / 1000),
      );
      setSecondsLeft(remaining);
    };
    updateCountdown();
    const intervalId = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(intervalId);
  }, [holdExpiresAt, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const expired = secondsLeft <= 0;
  const file = selectedFile?.bookingId === bookingId ? selectedFile.file : null;
  const paymentOptionId =
    selectedPaymentOption?.bookingId === bookingId
      ? selectedPaymentOption.id
      : "";
  const paymentOptions = paymentOptionsQuery.data ?? [];
  const selectedOption = paymentOptions.find(
    (option) => option.id === paymentOptionId,
  );
  const validationError =
    fileError?.bookingId === bookingId ? fileError.message : "";
  const mutationForBooking = paymentMutation.variables?.bookingId === bookingId;
  const uploaded = paymentMutation.isSuccess && mutationForBooking;
  const uploadError = mutationForBooking ? paymentMutation.error : null;
  const cashMutationForBooking =
    cashPaymentMutation.variables?.bookingId === bookingId;
  const cashConfirmed =
    cashPaymentMutation.isSuccess && cashMutationForBooking;
  const cashError = cashMutationForBooking ? cashPaymentMutation.error : null;

  const chooseFile = (selected: File | null) => {
    setFileError(null);
    if (!selected) {
      setSelectedFile(null);
      return;
    }
    const metadata = validatePaymentProofFileMetadata({
      name: selected.name,
      type: selected.type,
      size: selected.size,
    });
    if (!metadata.ok) {
      setSelectedFile(null);
      const message =
        metadata.reason === "unsupported_type"
          ? "Choose a JPEG, PNG, or WebP file."
          : metadata.reason === "invalid_extension"
            ? "The file extension must match the image type (jpg/jpeg, png, or webp)."
            : `File size must be greater than 0 and at most ${PAYMENT_PROOF_MAX_MB} MB.`;
      setFileError({ bookingId, message });
      return;
    }
    setSelectedFile({ bookingId, file: selected });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4">
      <section
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-payment-title"
        className="my-auto flex w-full max-w-xl flex-col gap-5 rounded-[2px] border border-border bg-card p-6 sm:p-8"
      >
        <header className="flex items-center justify-between gap-4 border-b border-border pb-4">
          <div className="flex items-center gap-2.5">
            <span
              className={`h-2.5 w-2.5 rounded-full ${uploaded ? "bg-success" : expired ? "bg-subtle" : "animate-pulse bg-destructive"}`}
            />
            <h2
              id="booking-payment-title"
              className="font-heading text-2xl font-medium text-foreground"
            >
              {uploaded || cashConfirmed
                ? cashConfirmed
                  ? "Booking confirmed"
                  : "Proof awaiting verification"
                : expired
                  ? "Payment window expired"
                  : "Booking slot locked"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] border border-border text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {uploaded || cashConfirmed ? (
          <div role="status" aria-live="polite" className="space-y-4 py-4 text-center">
            <CheckCircle2
              className="mx-auto h-11 w-11 text-success"
              aria-hidden="true"
            />
            <h3 className="font-heading text-3xl font-medium text-foreground">
              {cashConfirmed ? "Booking confirmed" : "Proof sent successfully"}
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {cashConfirmed
                ? "Cash bookings do not need admin approval. Please pay in cash at the branch when the service is completed."
                : "Your booking is awaiting admin verification. Keep the ticket code for reference."}
            </p>
            <p className="rounded-[2px] border border-border bg-background p-3 font-mono text-sm tracking-wider text-foreground">
              {ticketCode}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-[2px] bg-primary px-4 py-3.5 text-[11px] font-bold uppercase tracking-[0.14em] text-primary-foreground transition-colors hover:bg-primary-hover"
            >
              Done
            </button>
          </div>
        ) : expired ? (
          <div className="space-y-4 py-4 text-center">
            <AlertTriangle
              className="mx-auto h-11 w-11 text-destructive"
              aria-hidden="true"
            />
            <h3 className="font-heading text-3xl font-medium text-foreground">
              The slot is no longer locked
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              The booking payment window has ended. Please create a new booking.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-[2px] bg-primary px-4 py-3.5 text-[11px] font-bold uppercase tracking-[0.14em] text-primary-foreground transition-colors hover:bg-primary-hover"
            >
              Back
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-4 rounded-[2px] border border-border bg-background p-4">
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Payment time remaining
                </span>
                <span
                  className={`mt-1 block font-heading text-4xl font-medium tabular-nums ${secondsLeft <= 60 ? "text-destructive" : "text-accent-ink"}`}
                >
                  {String(minutes).padStart(2, "0")}:
                  {String(seconds).padStart(2, "0")}
                </span>
              </div>
              <Clock3 className="h-6 w-6 text-accent-ink" aria-hidden="true" />
            </div>
            <div className="space-y-2 rounded-[2px] border border-border bg-background p-4 text-sm">
              <p>
                <span className="text-muted-foreground">Branch:</span> {branchName}
              </p>
              <p>
                <span className="text-muted-foreground">Schedule:</span> {datetimeLabel}
              </p>
              <p>
                <span className="text-muted-foreground">Total:</span>{" "}
                <span className="font-semibold text-foreground">
                  {formatMoney(totalPrice, currency, locale)}
                </span>
              </p>
              <p>
                <span className="text-muted-foreground">Booking code:</span>{" "}
                <span className="font-mono">{ticketCode}</span>
              </p>
            </div>
            <section className="space-y-3">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                Choose a payment method
              </h3>
              {paymentOptionsQuery.isPending ? (
                <p className="text-sm text-muted-foreground">
                  Loading payment methods…
                </p>
              ) : paymentOptionsQuery.isError ? (
                <p
                  role="alert"
                  className="rounded-[2px] border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
                >
                  Failed to load payment methods:{" "}
                  {paymentOptionsQuery.error.message}
                </p>
              ) : paymentOptions.length === 0 ? (
                <p
                  role="alert"
                  className="rounded-[2px] border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
                >
                  No active payment methods yet. Please contact the admin before
                  continuing.
                </p>
              ) : (
                <div className="space-y-2">
                  {paymentOptions.map((option) => (
                    <label
                      key={option.id}
                      className={`block cursor-pointer rounded-[2px] border p-4 transition-colors ${
                        paymentOptionId === option.id
                          ? "border-primary bg-background"
                          : "border-border bg-background hover:border-primary/60"
                      }`}
                    >
                      <span className="flex items-center gap-2.5 text-sm font-semibold text-foreground">
                        <input
                          type="radio"
                          name="payment-option"
                          value={option.id}
                          checked={paymentOptionId === option.id}
                          onChange={() =>
                            setSelectedPaymentOption({
                              bookingId,
                              id: option.id,
                            })
                          }
                          className="h-4 w-4 accent-[var(--primary)]"
                        />
                        {option.label}
                      </span>
                      {paymentOptionId === option.id && (
                        <span className="mt-3 block space-y-2 text-sm">
                          {option.method === "BANK_TRANSFER" ? (
                            <>
                              <span className="block text-muted-foreground">
                                {option.bankName}
                              </span>
                              <span className="block font-mono text-lg tracking-wide text-foreground">
                                {option.accountNumber}
                              </span>
                              <span className="block text-muted-foreground">
                                Account holder: {option.accountHolder}
                              </span>
                            </>
                          ) : option.method === "CASH" ? (
                            <span className="block text-muted-foreground">
                              Pay in cash at the branch when the service is
                              completed.
                            </span>
                          ) : option.qrImageUrl ? (
                            <Image
                              src={option.qrImageUrl}
                              alt={`QR code for ${option.label}`}
                              width={240}
                              height={240}
                              unoptimized
                              className="mx-auto h-56 w-56 rounded-[2px] border border-border bg-white object-contain p-2"
                            />
                          ) : (
                            <span role="alert" className="block text-destructive">
                              The QRIS image is unavailable. Choose another
                              method or contact the admin.
                            </span>
                          )}
                          {option.instructions && (
                            <span className="block whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
                              {option.instructions}
                            </span>
                          )}
                        </span>
                      )}
                    </label>
                  ))}
                </div>
              )}
            </section>
            {selectedOption?.method !== "CASH" && (
              <label className="block text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                Payment proof (JPEG, PNG, WebP · max. 5 MB)
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) =>
                    chooseFile(event.target.files?.[0] ?? null)
                  }
                  className="mt-2 block w-full cursor-pointer rounded-[2px] border border-border bg-background text-sm text-foreground file:mr-3 file:border-0 file:border-r file:border-border file:bg-transparent file:px-3 file:py-2.5 file:text-[11px] file:font-bold file:uppercase file:tracking-[0.12em] file:text-foreground hover:border-primary"
                />
                {file && (
                  <span className="mt-2 block normal-case tracking-normal text-foreground">
                    {file.name}
                  </span>
                )}
              </label>
            )}
            {(validationError || uploadError || cashError) && (
              <p
                role="alert"
                className="rounded-[2px] border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
              >
                {validationError || uploadError?.message || cashError?.message}
              </p>
            )}
            {selectedOption?.method === "CASH" ? (
              <button
                type="button"
                onClick={() =>
                  cashPaymentMutation.mutate({
                    bookingId,
                    paymentOptionId,
                    accessToken: guestAccessToken,
                  })
                }
                disabled={
                  !selectedOption ||
                  cashPaymentMutation.isPending ||
                  paymentMutation.isPending ||
                  expired
                }
                className="flex w-full items-center justify-center gap-2 rounded-[2px] bg-primary px-4 py-4 text-[11px] font-bold uppercase tracking-[0.14em] text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                {cashPaymentMutation.isPending
                  ? "Confirming booking…"
                  : "Confirm cash booking"}
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  file &&
                  paymentMutation.mutate({
                    bookingId,
                    proof: file,
                    paymentOptionId,
                    accessToken: guestAccessToken,
                  })
                }
                disabled={
                  !file ||
                  !selectedOption ||
                  paymentMutation.isPending ||
                  cashPaymentMutation.isPending ||
                  expired
                }
                className="flex w-full items-center justify-center gap-2 rounded-[2px] bg-primary px-4 py-4 text-[11px] font-bold uppercase tracking-[0.14em] text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                {paymentMutation.isPending
                  ? "Sending proof…"
                  : "Send payment proof"}
              </button>
            )}
          </>
        )}
      </section>
    </div>
  );
}
