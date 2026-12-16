"use client";

import { useEffect, useRef } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import {
  ServiceCard,
  type ServiceListItem,
} from "@/components/home/services-section";
import { DEFAULT_CURRENCY, DEFAULT_LOCALE } from "@/lib/money";
import { fetchApiData, publicQueryKeys } from "@/lib/queries/api";

const PAGE_SIZE = 9;

type ServicesPage = {
  items: ServiceListItem[];
  nextPage: number | null;
};

export function ServicesInfiniteList({
  initialPage,
  currency = DEFAULT_CURRENCY,
  locale = DEFAULT_LOCALE,
}: {
  initialPage: ServicesPage;
  currency?: string;
  locale?: string;
}) {
  const loadMoreRef = useRef<HTMLButtonElement>(null);
  const {
    data,
    error,
    fetchNextPage,
    hasNextPage,
    isError,
    isFetchingNextPage,
    isPending,
    refetch,
  } = useInfiniteQuery({
    queryKey: publicQueryKeys.servicePages,
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      fetchApiData<ServicesPage>(
        `/api/public/services?page=${pageParam}&limit=${PAGE_SIZE}`,
      ),
    getNextPageParam: (lastPage) => lastPage.nextPage,
    initialData: {
      pages: [initialPage],
      pageParams: [1],
    },
    staleTime: 60_000,
  });

  const services = data?.pages.flatMap((page) => page.items) ?? [];

  useEffect(() => {
    const target = loadMoreRef.current;
    if (!target || !hasNextPage || isFetchingNextPage || isError) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          observer.disconnect();
          void fetchNextPage();
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(target);

    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isError, isFetchingNextPage]);

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <header className="mb-10 border-b border-border pb-8 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-primary">
          Daftar Layanan
        </p>
        <h1 className="mt-3 font-heading text-4xl font-extrabold uppercase tracking-tight text-foreground sm:text-5xl">
          Semua <span className="text-primary">Layanan</span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-sm text-muted-foreground sm:text-base">
          Jelajahi layanan aktif, lengkap dengan harga dan estimasi durasinya.
        </p>
      </header>

      {isPending ? (
        <p role="status" className="border border-border bg-card p-6 text-sm text-muted-foreground">
          Memuat layanan…
        </p>
      ) : isError && !data ? (
        <div role="alert" className="border border-destructive/40 bg-destructive/10 p-5 text-sm text-destructive">
          <p>
            Layanan gagal dimuat: {error.message}
          </p>
          <button type="button" onClick={() => void refetch()} className="mt-3 underline">
            Coba lagi
          </button>
        </div>
      ) : services.length === 0 ? (
        <p className="border border-border bg-card p-6 text-sm text-muted-foreground">
          Belum ada layanan yang tersedia. Silakan cek kembali nanti.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => (
              <ServiceCard
                key={service.id}
                service={service}
                currency={currency}
                locale={locale}
              />
            ))}
          </div>

          {isError && (
            <p role="alert" className="mt-6 text-center text-sm text-destructive">
              Gagal memuat layanan berikutnya.{" "}
              <button
                type="button"
                onClick={() => void fetchNextPage()}
                className="underline"
              >
                Coba lagi
              </button>
            </p>
          )}

          {hasNextPage && (
            <div className="mt-8 flex justify-center">
              <button
                ref={loadMoreRef}
                type="button"
                onClick={() => void fetchNextPage()}
                disabled={isFetchingNextPage}
                className="border border-primary px-5 py-3 text-xs font-bold uppercase tracking-wider text-foreground transition-colors hover:bg-primary hover:text-primary-foreground disabled:cursor-wait disabled:opacity-60"
              >
                {isFetchingNextPage ? "Memuat layanan…" : "Muat layanan lainnya"}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
