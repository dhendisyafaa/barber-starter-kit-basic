"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { AlertCircle } from "lucide-react";
import {
  ApiResponseError,
  customerQueryKeys,
  fetchApiData,
  publicQueryKeys,
} from "@/lib/queries/api";
import { DEFAULT_CURRENCY, DEFAULT_LOCALE, sumMoney } from "@/lib/money";
import {
  DEFAULT_TIMEZONE,
  formatInTimeZone,
  getDayBounds,
  getLocalDateKey,
  getLocalWeekday,
  tryResolveLocalDateTime,
} from "@/lib/timezone";
import { BookingStepper } from "./booking-stepper";
import { BookingSummarySlip } from "./booking-summary-slip";
import { SoftLockModal } from "./soft-lock-modal";
import { BranchOption, StepBranch } from "./step-branch";
import { CapsterOption, StepCapster } from "./step-capster";
import { CustomerFormData, StepCustomer } from "./step-customer";
import { StepDateTime } from "./step-datetime";
import { BookingServiceItem, StepServices } from "./step-services";

type BranchApiRow = {
  id: string;
  slug: string;
  name: string;
  city: string;
  address: string;
  phone: string | null;
  timezone: string;
  schedules: { dayOfWeek: number; openMinute: number; closeMinute: number }[];
};

type BarberApiRow = {
  id: string;
  name: string;
  bio: string | null;
  photoUrl: string | null;
  branchId: string;
  branch: { id: string; name: string; slug: string };
};

type ServiceApiRow = {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  priceMinor: number;
};

type AvailabilityResponse = { date: string; slots: string[] };
type BookingCustomerProfile = {
  profile: { id: string; role: string };
  customer: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
  };
};
type BookingResponse = {
  id: string;
  status: string;
  holdExpiresAt: string | null;
  startsAt: string;
  guestAccessToken?: string;
  paymentSummary?: {
    branchName: string;
    datetimeLabel: string;
    totalPrice: number;
  };
};

function formatMinute(minute: number) {
  return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
}

function todayInTimeZone(timeZone: string) {
  return getLocalDateKey(new Date(), timeZone);
}

export function BookingFormWorkbench({
  whatsappUrl,
  currency = DEFAULT_CURRENCY,
  locale = DEFAULT_LOCALE,
}: {
  whatsappUrl: string | null;
  currency?: string;
  locale?: string;
}) {
  const searchParams = useSearchParams();
  const [selectedBranchKey, setSelectedBranchKey] = useState(
    searchParams.get("branch") ?? "",
  );
  const [selectedCapsterId, setSelectedCapsterId] = useState("");
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>(() => {
    const serviceId = searchParams.get("service");
    return serviceId ? [serviceId] : [];
  });
  const [selectedDateState, setSelectedDateState] = useState<{
    dateKey: string;
    timeZone: string;
  } | null>(null);
  const [selectedTime, setSelectedTime] = useState("");
  const [customerData, setCustomerData] = useState<CustomerFormData>({
    name: "",
    phone: "",
    notes: "",
  });
  const [createdBooking, setCreatedBooking] = useState<BookingResponse | null>(
    null,
  );

  const branchesQuery = useQuery({
    queryKey: publicQueryKeys.branches,
    queryFn: () => fetchApiData<BranchApiRow[]>("/api/public/branches"),
  });
  const servicesQuery = useQuery({
    queryKey: publicQueryKeys.services,
    queryFn: () => fetchApiData<ServiceApiRow[]>("/api/public/services"),
  });
  const customerProfileQuery = useQuery({
    queryKey: customerQueryKeys.bookingProfile,
    queryFn: () =>
      fetchApiData<BookingCustomerProfile>("/api/customer/profile"),
    retry: false,
    staleTime: 0,
    refetchOnMount: "always",
  });
  const customerProfile =
    !customerProfileQuery.isError &&
    customerProfileQuery.data?.profile.role === "CUSTOMER"
      ? customerProfileQuery.data.customer
      : null;
  const isGuestBooking =
    (customerProfileQuery.isError &&
      customerProfileQuery.error instanceof ApiResponseError &&
      [401, 403, 404].includes(customerProfileQuery.error.status)) ||
    (customerProfileQuery.isSuccess &&
      customerProfileQuery.data.profile.role !== "CUSTOMER");
  const profileLoadError =
    customerProfileQuery.isError && !isGuestBooking
      ? customerProfileQuery.error instanceof Error
        ? customerProfileQuery.error.message
        : "Profil akun tidak dapat diperiksa."
      : "";
  const branches = branchesQuery.data ?? [];
  const services = servicesQuery.data;
  const activeBranch =
    branches.find(
      (branch) =>
        branch.id === selectedBranchKey || branch.slug === selectedBranchKey,
    ) ?? branches[0];
  const timeZone = activeBranch?.timezone || DEFAULT_TIMEZONE;
  // The selected date belongs to the timezone it was picked in. Before branches
  // load (or after switching to a branch in another timezone) "today" is
  // derived in the active branch's local calendar instead of keeping a date
  // computed from the default timezone.
  const selectedDateKey =
    selectedDateState && selectedDateState.timeZone === timeZone
      ? selectedDateState.dateKey
      : todayInTimeZone(timeZone);
  const selectDate = (dateKey: string) => {
    setSelectedDateState({ dateKey, timeZone });
  };
  const branchOptions: BranchOption[] = branches.map((branch, index) => ({
    id: branch.id,
    number: `CABANG #${String(index + 1).padStart(2, "0")}`,
    name: branch.name,
    city: branch.city,
    address: branch.address,
    phone: branch.phone,
    hours: branch.schedules.length
      ? (() => {
          const dayOfWeek = getLocalWeekday(selectedDateKey);
          const schedule = branch.schedules.find(
            (entry) => entry.dayOfWeek === dayOfWeek,
          );
          return schedule
            ? `${formatMinute(schedule.openMinute)}–${formatMinute(schedule.closeMinute)}`
            : "Tutup / jadwal belum tersedia";
        })()
      : "Jadwal belum tersedia",
  }));
  const selectedBranch = branchOptions.find(
    (branch) => branch.id === activeBranch?.id,
  );

  const barbersQuery = useQuery({
    queryKey: publicQueryKeys.barbers(activeBranch?.id ?? ""),
    queryFn: () =>
      fetchApiData<BarberApiRow[]>(
        `/api/public/barbers?branchId=${encodeURIComponent(activeBranch!.id)}`,
      ),
    enabled: Boolean(activeBranch?.id),
  });
  const capsters: CapsterOption[] = (barbersQuery.data ?? []).map((barber) => ({
    id: barber.id,
    name: barber.name,
    nickname: barber.name,
    specialty: barber.bio ?? "",
    photoUrl: barber.photoUrl,
  }));
  const selectedCapster =
    capsters.find((capster) => capster.id === selectedCapsterId) ?? capsters[0];
  const bookingServices: BookingServiceItem[] = useMemo(
    () =>
      (services ?? []).map((service) => ({
        id: service.id,
        title: service.name,
        description: service.description ?? "",
        duration: service.durationMinutes,
        price: service.priceMinor,
      })),
    [services],
  );
  const selectedServices = useMemo(
    () =>
      bookingServices.filter((service) =>
        selectedServiceIds.includes(service.id),
      ),
    [bookingServices, selectedServiceIds],
  );
  const totalDuration = selectedServices.reduce(
    (total, service) => total + service.duration,
    0,
  );
  const totalPrice = sumMoney(selectedServices.map((service) => service.price));

  const availabilityQuery = useQuery({
    queryKey: publicQueryKeys.availability(
      activeBranch?.id ?? "",
      selectedCapster?.id ?? "",
      selectedDateKey,
      totalDuration,
    ),
    queryFn: () => {
      const params = new URLSearchParams({
        branchId: activeBranch!.id,
        barberId: selectedCapster!.id,
        date: selectedDateKey,
        durationMinutes: String(totalDuration),
      });
      return fetchApiData<AvailabilityResponse>(
        `/api/public/availability?${params}`,
      );
    },
    enabled: Boolean(
      activeBranch?.id && selectedCapster?.id && totalDuration > 0,
    ),
    placeholderData: (previousData) => previousData,
  });
  const createBookingMutation = useMutation({
    mutationFn: (payload: {
      branchId: string;
      barberId: string;
      serviceIds: string[];
      startsAt: string;
      guestName?: string;
      guestPhone?: string;
      note: string;
    }) =>
      fetchApiData<BookingResponse>("/api/public/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }),
  });

  const availabilitySlots = availabilityQuery.data?.slots ?? [];
  const isValidToSubmit = Boolean(
    activeBranch &&
    selectedCapster &&
    selectedServices.length > 0 &&
    selectedTime &&
    availabilitySlots.includes(selectedTime) &&
    !availabilityQuery.isFetching &&
    !availabilityQuery.isError &&
    !customerProfileQuery.isPending &&
    !customerProfileQuery.isFetching &&
    !profileLoadError &&
    (!isGuestBooking ||
      (customerData.name.trim() && customerData.phone.trim())) &&
    !createBookingMutation.isPending,
  );

  const toggleService = (serviceId: string) => {
    setSelectedServiceIds((previous) =>
      previous.includes(serviceId)
        ? previous.filter((id) => id !== serviceId)
        : [...previous, serviceId],
    );
    setSelectedTime("");
  };
  const handleCustomerChange = (
    field: keyof CustomerFormData,
    value: string,
  ) => {
    setCustomerData((previous) => ({ ...previous, [field]: value }));
  };
  const resetBookingForm = () => {
    setSelectedBranchKey("");
    setSelectedCapsterId("");
    setSelectedServiceIds([]);
    setSelectedDateState(null);
    setSelectedTime("");
    setCustomerData({ name: "", phone: "", notes: "" });
  };
  const resolvedStart = selectedTime
    ? tryResolveLocalDateTime(selectedDateKey, selectedTime, timeZone)
    : null;
  const selectedStart =
    resolvedStart ?? getDayBounds(selectedDateKey, timeZone).start;
  const formattedDate = formatInTimeZone(selectedStart, timeZone, locale, {
    dateStyle: "full",
  });
  const formattedDateTime =
    selectedTime && resolvedStart
      ? `${formattedDate}, ${selectedTime}`
      : formattedDate;

  const handleCreateBooking = () => {
    if (!isValidToSubmit || !activeBranch || !selectedCapster) return;
    const startsAt = tryResolveLocalDateTime(
      selectedDateKey,
      selectedTime,
      timeZone,
    );
    if (!startsAt) {
      setSelectedTime("");
      return;
    }
    createBookingMutation.mutate(
      {
        branchId: activeBranch.id,
        barberId: selectedCapster.id,
        serviceIds: selectedServices.map((service) => service.id),
        startsAt: startsAt.toISOString(),
        ...(isGuestBooking
          ? {
              guestName: customerData.name.trim(),
              guestPhone: customerData.phone.trim(),
            }
          : {}),
        note: customerData.notes.trim(),
      },
      {
        onSuccess: (booking) => {
          setCreatedBooking({
            ...booking,
            paymentSummary: {
              branchName: activeBranch.name,
              datetimeLabel: formattedDateTime,
              totalPrice,
            },
          });
          resetBookingForm();
        },
      },
    );
  };
  const loadError =
    branchesQuery.error ??
    servicesQuery.error ??
    (activeBranch ? barbersQuery.error : null);

  return (
    <div className="flex w-full flex-col">
      <section className="w-full border-b border-border bg-card">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-end lg:px-8">
          <div className="flex max-w-3xl flex-col gap-2">
            <h1 className="font-heading text-3xl font-extrabold uppercase leading-none tracking-tight text-foreground sm:text-5xl">
              Booking kursi & jadwal
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Slot diperiksa berdasarkan jadwal cabang, jadwal capster, waktu
              istirahat, cuti, dan booking yang masih aktif.
            </p>
          </div>
          <div className="border border-border bg-background p-4 text-xs">
            <span className="block text-muted-foreground">Batas pembayaran</span>
            <span className="font-heading text-lg font-bold">15 MENIT</span>
          </div>
        </div>
        <BookingStepper currentStep={4} />
      </section>
      <div className="h-[6px] w-full border-b border-border stripe-blue" />

      <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        {(loadError || createBookingMutation.error) && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-2 border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {loadError instanceof Error
                ? loadError.message
                : createBookingMutation.error?.message}
            </span>
          </div>
        )}
        {branchesQuery.isFetching && !branchesQuery.isPending && (
          <p role="status" className="mb-4 text-xs text-muted-foreground">
            Memperbarui daftar cabang…
          </p>
        )}
        <div className="grid items-start gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="flex flex-col gap-10 lg:col-span-8">
            {branchesQuery.isPending ? (
              <p role="status" className="text-sm text-muted-foreground">
                Memuat cabang…
              </p>
            ) : branches.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada cabang aktif.</p>
            ) : (
              <StepBranch
                branches={branchOptions}
                selectedBranchId={activeBranch?.id ?? ""}
                onSelectBranch={(branchId) => {
                  setSelectedBranchKey(branchId);
                  setSelectedCapsterId("");
                  setSelectedTime("");
                }}
              />
            )}

            {barbersQuery.isPending && activeBranch ? (
              <p role="status" className="text-sm text-muted-foreground">
                Memuat capster…
              </p>
            ) : (
              <StepCapster
                capsters={capsters}
                selectedCapsterId={selectedCapster?.id ?? ""}
                onSelectCapster={(id) => {
                  setSelectedCapsterId(id);
                  setSelectedTime("");
                }}
              />
            )}

            {servicesQuery.isPending ? (
              <p role="status" className="text-sm text-muted-foreground">
                Memuat layanan…
              </p>
            ) : (
              <StepServices
                services={bookingServices}
                selectedServiceIds={selectedServiceIds}
                onToggleService={toggleService}
                currency={currency}
                locale={locale}
              />
            )}

            <StepDateTime
              timeZone={timeZone}
              selectedDateKey={selectedDateKey}
              selectedTime={selectedTime}
              availableTimes={availabilitySlots}
              canCheckAvailability={Boolean(
                activeBranch?.id &&
                selectedCapster?.id &&
                selectedServices.length > 0,
              )}
              selectedServiceCount={selectedServices.length}
              totalDurationMinutes={totalDuration}
              isLoading={
                Boolean(
                  activeBranch?.id &&
                  selectedCapster?.id &&
                  selectedServices.length,
                ) && availabilityQuery.isFetching
              }
              availabilityError={
                activeBranch &&
                selectedCapster &&
                selectedServices.length > 0 &&
                availabilityQuery.error instanceof Error
                  ? availabilityQuery.error.message
                  : ""
              }
              onRetry={() => void availabilityQuery.refetch()}
              onSelectDate={(date) => {
                selectDate(date);
                setSelectedTime("");
              }}
              onSelectTime={setSelectedTime}
            />
            <StepCustomer
              formData={customerData}
              customer={customerProfile}
              isCheckingProfile={
                customerProfileQuery.isPending ||
                customerProfileQuery.isFetching
              }
              profileError={profileLoadError}
              onChange={handleCustomerChange}
              onRetryProfile={() => void customerProfileQuery.refetch()}
            />
          </div>

          <BookingSummarySlip
            currency={currency}
            locale={locale}
            branch={selectedBranch}
            capster={selectedCapster}
            dateLabel={formattedDate}
            timeSlot={selectedTime}
            selectedServices={selectedServices}
            totalDurationMinutes={totalDuration}
            onSubmit={handleCreateBooking}
            isValidToSubmit={isValidToSubmit}
            whatsappUrl={whatsappUrl}
          />
        </div>
      </div>

      {createBookingMutation.isPending && (
        <p
          role="status"
          className="fixed bottom-4 right-4 z-40 border border-border bg-card px-4 py-3 text-sm"
        >
          Mengunci jadwal…
        </p>
      )}
      {createdBooking?.holdExpiresAt && createdBooking.paymentSummary && (
        <SoftLockModal
          currency={currency}
          locale={locale}
          isOpen
          onClose={() => setCreatedBooking(null)}
          branchName={createdBooking.paymentSummary.branchName}
          datetimeLabel={createdBooking.paymentSummary.datetimeLabel}
          totalPrice={createdBooking.paymentSummary.totalPrice}
          ticketCode={createdBooking.id.slice(0, 8).toUpperCase()}
          bookingId={createdBooking.id}
          holdExpiresAt={createdBooking.holdExpiresAt}
          guestAccessToken={createdBooking.guestAccessToken}
        />
      )}
    </div>
  );
}
