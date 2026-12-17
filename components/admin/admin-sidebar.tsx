"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  LayoutGrid,
  Receipt,
  Scissors,
  ChevronRight,
  CalendarDays,
  Store,
  Users,
  BarChart3,
  CreditCard,
  Settings,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ThemeToggle } from "@/components/theme-toggle";
import { fetchApiData, publicQueryKeys } from "@/lib/queries/api";
import type { SiteSettingsData } from "@/lib/site-settings-types";

interface AdminSidebarProps {
  activeTab?: string;
}

export function AdminSidebar({
  activeTab = "dashboard-overview",
}: AdminSidebarProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const siteSettingsQuery = useQuery({
    queryKey: publicQueryKeys.siteSettings,
    queryFn: () =>
      fetchApiData<SiteSettingsData>("/api/public/site-settings"),
    staleTime: 30 * 60 * 1000,
  });
  const businessName = siteSettingsQuery.data?.businessName ?? "Dhens Barbershop";
  const logoUrl = siteSettingsQuery.data?.logoUrl ?? "/brand-mark.svg";

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  const signOut = async () => {
    setIsSigningOut(true);
    setSignOutError("");
    try {
      const { error } = await createClient().auth.signOut({ scope: "local" });
      if (error) throw error;
      queryClient.clear();
      setIsOpen(false);
      router.replace("/admin/login");
      router.refresh();
    } catch (error) {
      setSignOutError(
        error instanceof Error ? error.message : "Could not sign out.",
      );
    } finally {
      setIsSigningOut(false);
    }
  };

  const navItems = [
    {
      id: "dashboard-overview",
      label: "Dashboard Overview",
      icon: LayoutGrid,
      href: "/admin",
    },
  ];

  const resourceItems = [
    {
      id: "bookings",
      label: "Bookings",
      icon: Receipt,
      href: "/admin/bookings",
    },
    { id: "branches", label: "Branches", icon: Store, href: "/admin/branches" },
    {
      id: "services",
      label: "Services",
      icon: Scissors,
      href: "/admin/services",
    },
    { id: "barbers", label: "Barbers", icon: Users, href: "/admin/barbers" },
    {
      id: "schedules",
      label: "Schedules",
      icon: CalendarDays,
      href: "/admin/schedules",
    },
    {
      id: "reports",
      label: "Reports",
      icon: BarChart3,
      href: "/admin/reports",
    },
    {
      id: "payment-options",
      label: "Payment Options",
      icon: CreditCard,
      href: "/admin/payment-options",
    },
    {
      id: "site-settings",
      label: "Site Settings",
      icon: Settings,
      href: "/admin/site-settings",
    },
  ];

  const renderNavLink = (item: {
    id: string;
    label: string;
    icon: typeof LayoutGrid;
    href: string;
  }) => {
    const isActive = activeTab === item.id;
    const Icon = item.icon;

    return (
      <Link
        key={item.id}
        href={item.href}
        onClick={() => setIsOpen(false)}
        aria-current={isActive ? "page" : undefined}
        className={`group flex items-center justify-between rounded-[2px] px-3 py-2.5 text-left transition-colors ${
          isActive
            ? "bg-primary text-primary-foreground"
            : "text-subtle-foreground hover:bg-hover hover:text-foreground"
        }`}
      >
        <span className="flex items-center gap-3">
          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em]">
            {item.label}
          </span>
        </span>
        <ChevronRight
          className={`h-3.5 w-3.5 ${
            isActive
              ? "text-primary-foreground"
              : "text-subtle group-hover:text-foreground"
          }`}
          aria-hidden="true"
        />
      </Link>
    );
  };

  return (
    <>
      <button
        type="button"
        aria-label={isOpen ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={isOpen}
        aria-controls="admin-navigation"
        onClick={() => setIsOpen((open) => !open)}
        className="fixed left-3 top-3 z-[60] inline-flex h-10 w-10 items-center justify-center rounded-[2px] border border-border bg-background text-foreground lg:hidden"
      >
        {isOpen ? (
          <X className="h-5 w-5" aria-hidden="true" />
        ) : (
          <Menu className="h-5 w-5" aria-hidden="true" />
        )}
      </button>
      {isOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 z-40 bg-black/70 lg:hidden"
        />
      )}
      <aside
        id="admin-navigation"
        className={`fixed inset-y-0 left-0 z-50 flex h-dvh w-72 max-w-[85vw] select-none flex-col justify-between overflow-y-auto border-r border-border bg-card transition-transform duration-200 lg:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex flex-col">
          <div className="flex h-16 items-center justify-between gap-3 border-b border-border bg-background pl-14 pr-4 lg:px-4">
            <Link href="/" className="group flex items-center gap-3">
              <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-[2px] border border-border bg-card">
                <Image
                  src={logoUrl}
                  alt={businessName}
                  fill
                  unoptimized
                  className="object-contain p-1"
                  priority
                />
              </span>
              <span className="flex flex-col leading-tight">
                <span className="font-heading text-lg font-medium text-foreground">
                  {businessName}
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent-ink">
                  Admin
                </span>
              </span>
            </Link>
            {siteSettingsQuery.error && (
              <p role="alert" className="mt-2 text-[10px] text-destructive">
                Failed to load site logo.
              </p>
            )}
          </div>

          <div className="flex items-center justify-between border-b border-border bg-inset px-4 py-2.5">
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Admin Workspace
            </span>
          </div>

          <div className="px-4 pb-2 pt-5">
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-subtle">
              Operational Console
            </span>
          </div>

          <nav aria-label="Operations navigation" className="flex flex-col gap-1 px-2">
            {navItems.map(renderNavLink)}
          </nav>

          <div className="px-4 pb-2 pt-5">
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-subtle">
              Resource Management
            </span>
          </div>
          <nav aria-label="Resource navigation" className="flex flex-col gap-1 px-2 pb-4">
            {resourceItems.map(renderNavLink)}
          </nav>
        </div>

        <div className="flex flex-col gap-2 border-t border-border bg-background p-3">
          <ThemeToggle showLabel />
          <div className="flex items-center justify-between px-1 pt-1">
            <button
              type="button"
              onClick={() => void signOut()}
              disabled={isSigningOut}
              className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              {isSigningOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
          {signOutError && (
            <p role="alert" className="text-xs text-destructive">
              {signOutError}
            </p>
          )}
        </div>
      </aside>
    </>
  );
}
