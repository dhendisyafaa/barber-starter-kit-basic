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
    <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
      <header className="mb-10 flex flex-col justify-between gap-6 border-b border-border pb-8 lg:flex-row lg:items-end">
        <div>
          <p className="eyebrow text-accent-ink">Service Menu</p>
          <h1 className="mt-3 font-heading text-4xl font-medium leading-[1.02] text-foreground sm:text-5xl">
            All services
          </h1>
        </div>
        <p className="max-w-md text-sm leading-6 text-muted-foreground sm:text-base lg:text-right">
          Explore active services with pricing and estimated duration.
        </p>
      </header>

      {isPending ? (
        <p
          role="status"
          className="border border-border bg-card p-6 text-sm text-muted-foreground"
        >
          Loading services…
        </p>
      ) : isError && !data ? (
        <div
          role="alert"
          className="border border-destructive/40 bg-destructive/10 p-5 text-sm text-destructive"
        >
          <p>Failed to load services: {error.message}</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-3 font-semibold underline underline-offset-4"
          >
            Try again
          </button>
        </div>
      ) : services.length === 0 ? (
        <p className="border border-border bg-card p-6 text-sm text-muted-foreground">
          No services are available yet. Please check back later.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 border-l border-t border-border md:grid-cols-2 lg:grid-cols-3">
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
            <p
              role="alert"
              className="mt-6 text-center text-sm text-destructive"
            >
              Failed to load more services.{" "}
              <button
                type="button"
                onClick={() => void fetchNextPage()}
                className="underline underline-offset-4"
              >
                Try again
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
                className="rounded-[2px] border border-primary px-5 py-3 text-[11px] font-bold uppercase tracking-[0.14em] text-foreground transition-colors hover:bg-primary hover:text-primary-foreground disabled:cursor-wait disabled:opacity-60"
              >
                {isFetchingNextPage
                  ? "Loading services…"
                  : "Load more services"}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
