"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Scissors } from "lucide-react";
import useEmblaCarousel from "embla-carousel-react";
import AutoScroll from "embla-carousel-auto-scroll";

export type HomeBarber = {
  id: string;
  name: string;
  bio: string | null;
  photoUrl: string | null;
  branchId: string;
  branchName: string;
};

export function BarbersSection({ barbers }: { barbers: HomeBarber[] }) {
  const [emblaRef] = useEmblaCarousel({ loop: true, dragFree: true }, [
    AutoScroll({ playOnInit: true, speed: 1.5, stopOnInteraction: false }),
  ]);

  return (
    <section
      id="barbers"
      className="w-full border-t border-border bg-background py-20 sm:py-28"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-10 px-5 sm:px-8">
        <div className="flex flex-col justify-between gap-5 border-b border-border pb-8 lg:flex-row lg:items-end">
          <div>
            <p className="eyebrow text-accent-ink">Barbers</p>
            <h2 className="mt-3 font-heading text-4xl font-medium leading-[1.02] text-foreground sm:text-5xl">
              Our barbers
            </h2>
          </div>
          <p className="max-w-md text-sm leading-6 text-muted-foreground sm:text-base lg:text-right">
            Choose the barber who best fits your style.
          </p>
        </div>

        {barbers.length === 0 ? (
          <p className="border border-border bg-card p-6 text-sm text-muted-foreground">
            No barbers are available yet. Please check back later.
          </p>
        ) : (
          <div
            className="cursor-grab overflow-hidden active:cursor-grabbing"
            ref={emblaRef}
          >
            <div className="-ml-5 flex touch-pan-y">
              {barbers.map((barber) => (
                <div
                  key={barber.id}
                  className="min-w-0 flex-[0_0_80%] pl-5 sm:flex-[0_0_45%] md:flex-[0_0_33.33%] lg:flex-[0_0_25%]"
                >
                  <article className="flex h-full flex-col overflow-hidden rounded-[2px] border border-border bg-card transition-colors hover:border-primary">
                    <div className="relative aspect-[4/5] bg-inset">
                      {barber.photoUrl ? (
                        <Image
                          src={barber.photoUrl}
                          alt={barber.name}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-sm text-muted-foreground">
                          <Scissors
                            className="h-7 w-7 text-accent-ink"
                            aria-hidden="true"
                          />
                          Barber photo not available yet.
                        </div>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col border-t border-border p-5">
                      <span className="eyebrow text-accent-ink">
                        {barber.branchName}
                      </span>
                      <h3 className="mt-2 font-heading text-2xl font-medium leading-tight text-foreground">
                        {barber.name}
                      </h3>
                      <p className="mb-5 mt-2 min-h-12 text-sm leading-relaxed text-muted-foreground">
                        {barber.bio || "Active barber at this branch."}
                      </p>
                      <Link
                        href={`/booking?branch=${encodeURIComponent(barber.branchId)}`}
                        className="mt-auto inline-flex items-center gap-1.5 self-start rounded-[2px] border border-border px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-foreground transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground"
                      >
                        Book
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
