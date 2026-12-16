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
  return error instanceof Error ? error.message : "Permintaan gagal.";
}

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
      setNotice("Pengaturan situs berhasil disimpan.");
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

  const settings = settingsQuery.data;
  const logoSrc = previewUrl ?? settings?.logoUrl ?? "/zeus-logo.jpg";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <AdminSidebar activeTab="site-settings" />
      <main className="ml-0 min-w-0 space-y-6 px-4 pb-8 pt-16 sm:px-6 lg:ml-72 lg:py-8">
        <header>
          <h1 className="text-3xl font-bold uppercase">Pengaturan Situs</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Atur tautan media sosial, WhatsApp admin, dan logo yang tampil di
            situs.
          </p>
        </header>

        {settingsQuery.error && (
          <p
            role="alert"
            className="border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
          >
            Gagal memuat pengaturan: {getErrorMessage(settingsQuery.error)}
          </p>
        )}
        {saveMutation.error && (
          <p
            role="alert"
            className="border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
          >
            Gagal menyimpan: {getErrorMessage(saveMutation.error)}
          </p>
        )}
        {notice && (
          <p
            role="status"
            className="border border-success/40 bg-success/10 p-3 text-sm text-success"
          >
            {notice}
          </p>
        )}

        {settingsQuery.isPending ? (
          <p
            role="status"
            className="border border-border bg-card p-5 text-sm text-muted-foreground"
          >
            Memuat pengaturan situs…
          </p>
        ) : settings ? (
          <form
            key={settingsQuery.dataUpdatedAt}
            onSubmit={handleSubmit}
            className="space-y-6"
          >
            <section className="border border-border bg-card p-5">
              <h2 className="font-bold uppercase">Logo situs</h2>
              <div className="mt-4 flex flex-wrap items-center gap-5">
                <div className="relative h-24 w-40 overflow-hidden border border-border bg-background">
                  <Image
                    src={logoSrc}
                    alt="Pratinjau logo Zeus BarberHouse"
                    fill
                    unoptimized
                    className="object-contain p-2"
                  />
                </div>
                <div className="space-y-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 border border-border px-3 py-2 text-xs font-semibold uppercase hover:border-primary">
                    <ImagePlus className="h-4 w-4" />
                    Pilih logo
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
                        aria-label="Batalkan pilihan logo"
                        onClick={() => {
                          setSelectedFile(null);
                          if (fileInputRef.current)
                            fileInputRef.current.value = "";
                        }}
                        className="text-destructive hover:underline"
                      >
                        Hapus pilihan
                      </button>
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground">
                    JPEG, PNG, atau WebP. Maksimal 5 MB.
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
                    />
                    Reset ke logo bawaan
                  </label>
                </div>
              </div>
            </section>

            <section className="grid gap-4 border border-border bg-card p-5 sm:grid-cols-2">
              <h2 className="sm:col-span-2 font-bold uppercase">
                Media sosial
              </h2>
              <label className="space-y-1 text-xs font-semibold text-muted-foreground">
                Instagram
                <input
                  name="instagramUrl"
                  type="url"
                  maxLength={2048}
                  defaultValue={settings.instagramUrl ?? ""}
                  placeholder="https://instagram.com/..."
                  className="w-full border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-muted-foreground">
                TikTok
                <input
                  name="tiktokUrl"
                  type="url"
                  maxLength={2048}
                  defaultValue={settings.tiktokUrl ?? ""}
                  placeholder="https://tiktok.com/@..."
                  className="w-full border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-muted-foreground sm:col-span-2">
                Facebook
                <input
                  name="facebookUrl"
                  type="url"
                  maxLength={2048}
                  defaultValue={settings.facebookUrl ?? ""}
                  placeholder="https://facebook.com/..."
                  className="w-full border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </label>
            </section>

            <section className="space-y-3 border border-border bg-card p-5">
              <h2 className="font-bold uppercase">WhatsApp admin</h2>
              <label className="block space-y-1 text-xs font-semibold text-muted-foreground">
                Nomor WhatsApp
                <input
                  name="whatsappPhone"
                  type="tel"
                  maxLength={32}
                  defaultValue={settings.whatsappPhone}
                  placeholder="+6281234567890"
                  className="w-full border border-border bg-background px-3 py-2 text-sm text-foreground sm:max-w-md"
                />
              </label>
              <p className="text-xs text-muted-foreground">
                Gunakan kode negara, tanpa angka 0 di depan nomor lokal. Contoh:
                +6281234567890.
              </p>
            </section>

            <button
              type="submit"
              disabled={saveMutation.isPending || settingsQuery.isFetching}
              className="inline-flex items-center gap-2 bg-primary px-5 py-3 text-xs font-bold uppercase text-primary-foreground disabled:opacity-50"
            >
              {clearLogo ? (
                <Trash2 className="h-4 w-4" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {saveMutation.isPending ? "Menyimpan…" : "Simpan pengaturan"}
            </button>
          </form>
        ) : null}
      </main>
    </div>
  );
}
