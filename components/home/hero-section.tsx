import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight } from "lucide-react";

export function HeroSection({
  branchCount,
  barberCount,
  tagline,
  description,
}: {
  branchCount: number;
  barberCount: number;
  tagline: string;
  description: string;
}) {
  return (
    <section className="w-full">
      <div className="relative overflow-hidden bg-[#12100e] text-[#f4efe6]">
        <Image
          src="/hero-background.jpg"
          alt=""
          aria-hidden="true"
          fill
          priority
          sizes="100vw"
          unoptimized
          className="pointer-events-none object-cover object-center opacity-40"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#12100e]/70 via-[#12100e]/20 to-[#12100e]/80"
        />

        <div className="relative mx-auto w-full max-w-7xl px-5 pb-16 pt-8 sm:px-8 sm:pb-20 sm:pt-10 lg:pb-24">
          <div className="flex items-center justify-between gap-4 border-b border-[#f4efe6]/10 pb-4 text-[10px] font-bold uppercase tracking-[0.16em] text-[#c9bfb1] sm:pb-5 sm:tracking-[0.2em]">
            <span className="flex shrink-0 items-center gap-2.5">
              Barbershop
            </span>
            <span className="flex items-center gap-1.5 whitespace-nowrap sm:gap-2">
              <span>
                {branchCount} {branchCount === 1 ? "branch" : "branches"}
              </span>
              <span aria-hidden="true">/</span>
              <span>
                {barberCount} {barberCount === 1 ? "barber" : "barbers"}
              </span>
            </span>
          </div>

          <div className="relative mx-auto flex max-w-5xl flex-col items-center pt-12 text-center sm:pt-16 lg:pt-20">
            <h1 className="hero-headline hero-rise max-w-5xl break-words font-heading font-medium uppercase text-[#f4efe6] text-balance">
              {tagline}
            </h1>
            <p className="hero-rise hero-rise-1 mt-6 max-w-xl text-pretty text-sm leading-7 text-[#c9bfb1] sm:text-base">
              {description}
            </p>
            <div className="hero-rise hero-rise-2 mt-9 flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row sm:items-center">
              <Link
                href="/booking"
                className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-[2px] bg-primary px-6 py-3.5 text-[11px] font-bold uppercase tracking-[0.16em] text-primary-foreground transition-[background-color,transform] duration-200 hover:-translate-y-0.5 hover:bg-primary-hover active:translate-y-0 motion-reduce:transform-none"
              >
                Book Now
                <ArrowUpRight
                  className="h-4 w-4 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transform-none"
                  aria-hidden="true"
                />
              </Link>
              <a
                href="#pricelist"
                className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-[2px] border border-[#b08d57]/75 px-6 py-3.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#f4efe6] transition-colors duration-200 hover:border-[#b08d57] hover:bg-[#b08d57]/10 hover:text-[#d6b680]"
              >
                <ArrowDown
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-y-0.5 motion-reduce:transform-none"
                  aria-hidden="true"
                />
                View services
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
