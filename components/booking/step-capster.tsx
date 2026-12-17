"use client";

import Image from "next/image";
import { CheckCircle2, Scissors } from "lucide-react";

export interface CapsterOption {
  id: string;
  name: string;
  nickname: string;
  specialty: string;
  photoUrl?: string | null;
}

interface StepCapsterProps {
  capsters: CapsterOption[];
  selectedCapsterId: string;
  onSelectCapster: (capsterId: string) => void;
}

export function StepCapster({
  capsters,
  selectedCapsterId,
  onSelectCapster,
}: StepCapsterProps) {
  return (
    <section id="step-capster" className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-4 border-b border-border pb-3">
        <div className="flex items-center gap-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-[2px] border border-primary/40 font-heading text-sm font-medium text-accent-ink">
            2
          </span>
          <h2 className="font-heading text-2xl font-medium uppercase tracking-tight text-foreground">
            CHOOSE A BARBER
          </h2>
        </div>
      </div>

      {capsters.length === 0 ? (
        <p className="rounded-[2px] border border-border bg-card p-4 text-sm text-muted-foreground">
          There are no active barbers at this branch yet.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {capsters.map((capster) => {
            const isSelected = selectedCapsterId === capster.id;
            return (
              <button
                type="button"
                key={capster.id}
                onClick={() => onSelectCapster(capster.id)}
                aria-pressed={isSelected}
                className={`flex items-center gap-4 rounded-[2px] border bg-card p-4 text-left transition-colors ${
                  isSelected
                    ? "border-primary"
                    : "border-border hover:border-primary/60"
                }`}
              >
                <span className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-[2px] border border-border bg-inset">
                  {capster.photoUrl ? (
                    <Image
                      src={capster.photoUrl}
                      alt={capster.name}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  ) : (
                    <Scissors
                      className="h-6 w-6 text-accent-ink"
                      aria-hidden="true"
                    />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2 font-heading text-lg font-medium text-foreground">
                    <span className="truncate">{capster.name}</span>
                    {isSelected && (
                      <CheckCircle2
                        className="h-5 w-5 shrink-0 text-accent-ink"
                        aria-hidden="true"
                      />
                    )}
                  </span>
                  {capster.specialty && (
                    <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                      {capster.specialty}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
