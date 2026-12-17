"use client";

import { Clock, Check } from "lucide-react";

export interface BranchOption {
  id: string;
  number: string;
  name: string;
  city: string;
  address: string;
  hours: string;
  phone: string | null;
}

interface StepBranchProps {
  branches: BranchOption[];
  selectedBranchId: string;
  onSelectBranch: (branchId: string) => void;
}

export function StepBranch({
  branches,
  selectedBranchId,
  onSelectBranch,
}: StepBranchProps) {
  return (
    <section id="step-cabang" className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-4 border-b border-border pb-3">
        <div className="flex items-center gap-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-[2px] border border-primary/40 font-heading text-sm font-medium text-accent-ink">
            1
          </span>
          <h2 className="font-heading text-2xl font-medium uppercase tracking-tight text-foreground">
            CHOOSE A BRANCH
          </h2>
        </div>
        <span className="hidden text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground sm:inline-block">
          {branches.length} active {branches.length === 1 ? "branch" : "branches"}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {branches.map((branch) => {
          const isSelected = selectedBranchId === branch.id;

          return (
            <button
              type="button"
              key={branch.id}
              onClick={() => onSelectBranch(branch.id)}
              aria-pressed={isSelected}
              className={`relative flex cursor-pointer flex-col justify-between rounded-[2px] border p-5 text-left transition-colors ${
                isSelected
                  ? "border-primary bg-card"
                  : "border-border bg-card hover:border-primary/60"
              }`}
            >
              <div>
                <div className="mb-3 flex items-start justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-accent-ink">
                    {branch.number}
                  </span>
                  {isSelected && (
                    <span className="inline-flex items-center gap-1 rounded-[2px] bg-primary px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] text-primary-foreground">
                      <Check className="h-3 w-3" aria-hidden="true" />
                      SELECTED
                    </span>
                  )}
                </div>

                <h3 className="mb-1 font-heading text-xl font-medium leading-tight text-foreground">
                  {branch.name}
                </h3>
                <p className="mb-4 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                  {branch.address}
                </p>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-border pt-3 text-[11px] text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-accent-ink" aria-hidden="true" />
                  {branch.hours}
                </span>
                <span className="font-semibold text-foreground">
                  {branch.city}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
