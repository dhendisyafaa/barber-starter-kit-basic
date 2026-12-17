"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Save, Trash2 } from "lucide-react";
import { AdminSidebar } from "./admin-sidebar";
import {
  adminQueryKeys,
  fetchAdminData,
  fetchAdminSiteSettings,
} from "@/lib/admin/queries";
import { publicQueryKeys } from "@/lib/queries/api";
import type { SiteSettingsData } from "@/lib/site-settings-types";

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Request failed.";
}

const labelClass =
  "block space-y-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground";
const controlClass =
  "w-full rounded-[2px] border border-border bg-background px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-foreground outline-none transition-colors placeholder:text-subtle focus:border-primary focus:bg-card";
const sectionClass =
  "rounded-[2px] border border-border bg-card p-5 sm:p-6";
const sectionTitleClass =
  "font-heading text-xl font-medium text-foreground sm:col-span-2";

export function AdminSiteSettingsWorkbench() {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [clearLogo, setClearLogo] = useState(false);
  const [notice, setNotice] = useState("");
  const settingsQuery = useQuery({
    queryKey: adminQueryKeys.siteSettings,
    queryFn: fetchAdminSiteSettings,
  });
  const settings = settingsQuery.data;
  const primaryColor = settings?.primaryColor;
  const accentColor = settings?.accentColor;

  useEffect(() => {
    if (!primaryColor || !accentColor) return;
    document.documentElement.style.setProperty("--primary", primaryColor);
    document.documentElement.style.setProperty(
      "--primary-hover",
      `color-mix(in srgb, ${primaryColor} 82%, black)`,
    );
    document.documentElement.style.setProperty("--ring", primaryColor);
    document.documentElement.style.setProperty("--accent", accentColor);
  }, [accentColor, primaryColor]);

  const previewUrl = useMemo(
    () => (selectedFile ? URL.createObjectURL(selectedFile) : null),
    [selectedFile],
  );
  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  const saveMutation = useMutation({
    mutationFn: (formData: FormData) =>
      fetchAdminData<SiteSettingsData>("/api/admin/site-settings", {
        method: "PATCH",
        body: formData,
      }),
    onSuccess: async (settings) => {
      setNotice("Site settings saved successfully.");
      setSelectedFile(null);
      setClearLogo(false);
      queryClient.setQueryData(adminQueryKeys.siteSettings, settings);
      queryClient.setQueryData(publicQueryKeys.siteSettings, settings);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: adminQueryKeys.siteSettings,
        }),
        queryClient.invalidateQueries({
          queryKey: publicQueryKeys.siteSettings,
        }),
      ]);
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice("");
    const formData = new FormData(event.currentTarget);
    formData.set("clearLogo", clearLogo ? "true" : "false");
    saveMutation.mutate(formData);
  };

  const logoSrc = previewUrl ?? settings?.logoUrl ?? "/brand-mark.svg";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <AdminSidebar activeTab="site-settings" />
      <main id="main-content" className="ml-0 min-w-0 space-y-6 px-4 pb-8 pt-16 sm:px-6 lg:ml-72 lg:px-8 lg:py-8">
        <header className="border-b border-border pb-5">
          <p className="eyebrow text-accent-ink">Identity &amp; Contact</p>
          <h1 className="mt-2 font-heading text-3xl font-medium leading-tight text-foreground sm:text-4xl">
            Site Settings
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            Configure social media links, admin WhatsApp, and the logo shown on
            the site.
          </p>
        </header>

        {settingsQuery.error && (
          <p
            role="alert"
            className="rounded-[2px] border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
          >
            Failed to load settings: {getErrorMessage(settingsQuery.error)}
          </p>
        )}
        {saveMutation.error && (
          <p
            role="alert"
            className="rounded-[2px] border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
          >
            Failed to save: {getErrorMessage(saveMutation.error)}
          </p>
        )}
        {notice && (
          <p
            role="status"
            className="rounded-[2px] border border-success/40 bg-success/10 p-3 text-sm text-success"
          >
            {notice}
          </p>
        )}

        {settingsQuery.isPending ? (
          <p
            role="status"
            className="rounded-[2px] border border-border bg-card p-5 text-sm text-muted-foreground"
          >
            Loading site settings…
          </p>
        ) : settings ? (
          <form
            key={settingsQuery.dataUpdatedAt}
            onSubmit={handleSubmit}
            className="space-y-6"
          >
            <section className={sectionClass}>
              <h2 className={sectionTitleClass}>Business identity</h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className={labelClass}>
                  Business name
                  <input
                    required
                    name="businessName"
                    type="text"
                    maxLength={80}
                    defaultValue={settings.businessName}
                    className={controlClass}
                  />
                </label>
                <label className={labelClass}>
                  Tagline
                  <input
                    required
                    name="tagline"
                    type="text"
                    maxLength={120}
                    defaultValue={settings.tagline}
                    className={controlClass}
                  />
                </label>
                <label className={`${labelClass} sm:col-span-2`}>
                  Site description
                  <textarea
                    required
                    name="description"
                    maxLength={500}
                    rows={3}
                    defaultValue={settings.description}
                    className={`${controlClass} resize-y`}
                  />
                </label>
              </div>
            </section>

            <section className={sectionClass}>
              <h2 className={sectionTitleClass}>Site logo</h2>
              <div className="mt-5 flex flex-wrap items-center gap-5">
                <div className="relative h-24 w-40 overflow-hidden rounded-[2px] border border-border bg-background">
                  <Image
                    src={logoSrc}
                    alt={`${settings.businessName} logo preview`}
                    fill
                    unoptimized
                    className="object-contain p-2"
                  />
                </div>
                <div className="space-y-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-[2px] border border-border bg-background px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-[0.12em] text-foreground transition-colors hover:border-primary">
                    <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    Choose logo
                    <input
                      ref={fileInputRef}
                      name="logo"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={clearLogo}
                      onChange={(event) => {
                        setSelectedFile(event.currentTarget.files?.[0] ?? null);
                        setNotice("");
                      }}
                      className="sr-only"
                    />
                  </label>
                  {selectedFile && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="max-w-56 truncate">
                        {selectedFile.name}
                      </span>
                      <button
                        type="button"
                        aria-label="Clear logo selection"
                        onClick={() => {
                          setSelectedFile(null);
                          if (fileInputRef.current)
                            fileInputRef.current.value = "";
                        }}
                        className="text-destructive underline underline-offset-4 hover:text-foreground"
                      >
                        Clear selection
                      </button>
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground">
                    JPEG, PNG, or WebP. Maximum 5 MB.
                  </p>
                  <label className="flex items-center gap-2 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={clearLogo}
                      disabled={Boolean(selectedFile)}
                      onChange={(event) => {
                        setClearLogo(event.currentTarget.checked);
                        setNotice("");
                      }}
                      className="h-4 w-4 accent-[var(--primary)]"
                    />
                    Reset to default logo
                  </label>
                </div>
              </div>
            </section>

            <section className={`${sectionClass} grid gap-4 sm:grid-cols-2`}>
              <h2 className={sectionTitleClass}>Brand colors</h2>
              <label className="flex items-center justify-between gap-3 rounded-[2px] border border-border bg-background px-4 py-3 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                Primary color
                <input
                  name="primaryColor"
                  type="color"
                  required
                  defaultValue={settings.primaryColor}
                  aria-label="Primary color"
                  className="h-10 w-16 cursor-pointer rounded-[2px] border border-border bg-background p-1"
                />
              </label>
              <label className="flex items-center justify-between gap-3 rounded-[2px] border border-border bg-background px-4 py-3 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                Accent color
                <input
                  name="accentColor"
                  type="color"
                  required
                  defaultValue={settings.accentColor}
                  aria-label="Accent color"
                  className="h-10 w-16 cursor-pointer rounded-[2px] border border-border bg-background p-1"
                />
              </label>
            </section>

            <section className={`${sectionClass} grid gap-4 sm:grid-cols-2`}>
              <h2 className={sectionTitleClass}>Currency &amp; locale</h2>
              <label className={labelClass}>
                Currency code (ISO 4217)
                <input
                  required
                  name="currency"
                  type="text"
                  maxLength={3}
                  defaultValue={settings.currency}
                  placeholder="IDR"
                  className={`${controlClass} uppercase`}
                />
              </label>
              <label className={labelClass}>
                Locale (BCP 47)
                <input
                  required
                  name="locale"
                  type="text"
                  maxLength={35}
                  defaultValue={settings.locale}
                  placeholder="en-US"
                  className={controlClass}
                />
              </label>
              <p className="text-xs leading-relaxed text-muted-foreground sm:col-span-2">
                Service, transaction, and payment amounts are stored in the
                smallest unit of this currency (for example, IDR 50,000 = 50000
                for a currency without decimals, USD 12.34 = 1234 for a
                two-decimal currency). Numbers are displayed according to the
                selected locale.
              </p>
            </section>

            <section className={`${sectionClass} grid gap-4 sm:grid-cols-2`}>
              <h2 className={sectionTitleClass}>Business contact</h2>
              <label className={labelClass}>
                Phone
                <input
                  name="contactPhone"
                  type="tel"
                  maxLength={32}
                  defaultValue={settings.contactPhone}
                  placeholder="+1 555 0100"
                  className={controlClass}
                />
              </label>
              <label className={labelClass}>
                Email
                <input
                  name="contactEmail"
                  type="email"
                  maxLength={254}
                  defaultValue={settings.contactEmail ?? ""}
                  placeholder="hello@example.com"
                  className={controlClass}
                />
              </label>
            </section>

            <section className={`${sectionClass} grid gap-4 sm:grid-cols-2`}>
              <h2 className={sectionTitleClass}>Social media</h2>
              <label className={labelClass}>
                Instagram
                <input
                  name="instagramUrl"
                  type="url"
                  maxLength={2048}
                  defaultValue={settings.instagramUrl ?? ""}
                  placeholder="https://instagram.com/..."
                  className={controlClass}
                />
              </label>
              <label className={labelClass}>
                TikTok
                <input
                  name="tiktokUrl"
                  type="url"
                  maxLength={2048}
                  defaultValue={settings.tiktokUrl ?? ""}
                  placeholder="https://tiktok.com/@..."
                  className={controlClass}
                />
              </label>
              <label className={`${labelClass} sm:col-span-2`}>
                Facebook
                <input
                  name="facebookUrl"
                  type="url"
                  maxLength={2048}
                  defaultValue={settings.facebookUrl ?? ""}
                  placeholder="https://facebook.com/..."
                  className={controlClass}
                />
              </label>
            </section>

            <section className={`${sectionClass} space-y-3`}>
              <h2 className="font-heading text-xl font-medium text-foreground">
                Business WhatsApp
              </h2>
              <label className={labelClass}>
                WhatsApp number
                <input
                  name="whatsappPhone"
                  type="tel"
                  maxLength={32}
                  defaultValue={settings.whatsappPhone}
                  placeholder="+1 555 0100"
                  className={`${controlClass} sm:max-w-md`}
                />
              </label>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Use the country code without a leading 0 on the local number.
                Example: +1 555 0100.
              </p>
            </section>

            <div className="flex justify-end border-t border-border pt-5">
              <button
                type="submit"
                disabled={saveMutation.isPending || settingsQuery.isFetching}
                className="inline-flex items-center gap-2 rounded-[2px] bg-primary px-6 py-3.5 text-[11px] font-bold uppercase tracking-[0.14em] text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-50"
              >
                {clearLogo ? (
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Save className="h-4 w-4" aria-hidden="true" />
                )}
                {saveMutation.isPending ? "Saving…" : "Save settings"}
              </button>
            </div>
          </form>
        ) : null}
      </main>
    </div>
  );
}
