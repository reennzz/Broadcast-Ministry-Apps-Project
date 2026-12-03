"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { errorMessage, useAuth, useGuard } from "@/components/auth-provider";
import { Button, Field, Notice, inputClass } from "@/components/ui";
import { api } from "@/lib/api";
import { downloadGearImage } from "@/lib/gear-image";
import { GearItem } from "@/lib/labels";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export default function GearPage() {
  const auth = useAuth();
  const guard = useGuard();
  const isAdmin = auth.ready && Boolean(auth.username);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [items, setItems] = useState<GearItem[]>([]);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<GearItem | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadGear = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await api<GearItem[]>("/gear");
      setItems(rows);
    } catch (err: unknown) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGear();
  }, [loadGear]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return items;
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(term) ||
        item.description.toLowerCase().includes(term) ||
        item.serialNumber.toLowerCase().includes(term),
    );
  }, [items, search]);

  function resetForm() {
    setEditing(null);
    setName("");
    setDescription("");
    setSerialNumber("");
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function startEdit(item: GearItem) {
    setEditing(item);
    setName(item.name);
    setDescription(item.description);
    setSerialNumber(item.serialNumber);
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setError(null);
    setStatusMessage(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleFileChange(nextFile: File | null) {
    setError(null);
    if (!nextFile) {
      setFile(null);
      return;
    }
    if (!ALLOWED_TYPES.has(nextFile.type)) {
      setError("Format gambar harus JPG, PNG, atau WebP.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      setFile(null);
      return;
    }
    if (nextFile.size > MAX_BYTES) {
      setError("Ukuran gambar maksimal 5 MB.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      setFile(null);
      return;
    }
    setFile(nextFile);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setStatusMessage(null);

    const body = new FormData();
    body.append("name", name.trim());
    body.append("description", description.trim());
    body.append("serialNumber", serialNumber.trim());
    if (file) {
      body.append("image", file);
    }

    try {
      if (editing) {
        const updated = await api<GearItem>(`/gear/${editing.id}`, {
          method: "PATCH",
          body,
        });
        setItems((prev) =>
          prev
            .map((item) => (item.id === updated.id ? updated : item))
            .sort((a, b) => a.name.localeCompare(b.name)),
        );
        setStatusMessage(`Gear "${updated.name}" diperbarui.`);
      } else {
        const created = await api<GearItem>("/gear", {
          method: "POST",
          body,
        });
        setItems((prev) =>
          [...prev, created].sort((a, b) => a.name.localeCompare(b.name)),
        );
        setStatusMessage(`Gear "${created.name}" ditambahkan.`);
      }
      resetForm();
    } catch (err: unknown) {
      if (guard(err)) return;
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item: GearItem) {
    if (!window.confirm(`Hapus gear "${item.name}"?`)) return;
    setDeletingId(item.id);
    setError(null);
    setStatusMessage(null);
    try {
      await api(`/gear/${item.id}`, { method: "DELETE" });
      setItems((prev) => prev.filter((row) => row.id !== item.id));
      if (editing?.id === item.id) resetForm();
      setStatusMessage(`Gear "${item.name}" dihapus.`);
    } catch (err: unknown) {
      if (guard(err)) return;
      setError(errorMessage(err));
    } finally {
      setDeletingId(null);
    }
  }

  async function handleDownloadImage() {
    setDownloading(true);
    setError(null);
    setStatusMessage(null);
    try {
      await downloadGearImage(filtered, "katalog-gear.png");
      setStatusMessage(
        `Gambar katalog gear (${filtered.length} item) berhasil diunduh.`,
      );
    } catch (err: unknown) {
      setError(errorMessage(err));
    } finally {
      setDownloading(false);
    }
  }

  const shownPreview = previewUrl ?? editing?.imagePath ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted">
            Inventaris Peralatan
          </p>
          <h1 className="font-display text-3xl font-bold text-black">
            Katalog Gear
          </h1>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {isAdmin && (
            <Button
              type="button"
              variant="ghost"
              disabled={downloading || loading || filtered.length === 0}
              onClick={() => void handleDownloadImage()}
            >
              {downloading ? "Menyiapkan Gambar..." : "Download Gambar Gear"}
            </Button>
          )}
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cari gear atau nomor seri..."
            className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-foreground outline-none focus:border-black sm:w-64"
          />
        </div>
      </div>

      {error && <Notice>{error}</Notice>}
      {statusMessage && (
        <p className="rounded-lg border border-black bg-neutral-100 px-3 py-2 text-sm text-black">
          {statusMessage}
        </p>
      )}

      {isAdmin && (
        <section className="rounded-2xl border border-line bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-black">
              {editing ? `Ubah Gear: ${editing.name}` : "Tambah Gear Baru"}
            </h2>
            {editing && (
              <Button type="button" variant="ghost" onClick={resetForm}>
                Batal Ubah
              </Button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
            <Field label="Nama Gear">
              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                maxLength={120}
                className={inputClass}
                placeholder="Contoh: Sony FX3"
              />
            </Field>

            <Field label="Nomor Seri">
              <input
                type="text"
                value={serialNumber}
                onChange={(event) => setSerialNumber(event.target.value)}
                maxLength={120}
                className={inputClass}
                placeholder="Opsional"
              />
            </Field>

            <Field label="Deskripsi">
              <input
                type="text"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                maxLength={500}
                className={inputClass}
                placeholder="Keterangan singkat kondisi/kelengkapan"
              />
            </Field>

            <Field label="Foto Gear (JPG, PNG, atau WebP, maks. 5 MB)">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) =>
                  handleFileChange(event.target.files?.[0] ?? null)
                }
                className="block w-full rounded-lg border border-line bg-white px-3 py-1.5 text-sm text-muted file:mr-3 file:rounded-md file:border file:border-neutral-300 file:bg-neutral-100 file:px-3 file:py-1 file:text-xs file:font-medium file:text-black"
              />
            </Field>

            {shownPreview && (
              <div className="sm:col-span-2">
                <p className="mb-1 text-xs font-medium text-muted">
                  Pratinjau Foto
                </p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={shownPreview}
                  alt="Pratinjau gear"
                  className="h-40 w-60 rounded-xl border border-line object-cover"
                />
              </div>
            )}

            <div className="flex justify-end sm:col-span-2">
              <Button type="submit" disabled={saving}>
                {saving
                  ? "Menyimpan..."
                  : editing
                    ? "Simpan Perubahan"
                    : "Tambah Gear"}
              </Button>
            </div>
          </form>
        </section>
      )}

      {loading ? (
        <div className="rounded-2xl border border-line bg-white p-10 text-center text-sm text-muted">
          Memuat katalog gear...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-line bg-white p-10 text-center text-sm text-muted">
          Belum ada gear yang sesuai.
        </div>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-line bg-white"
            >
              <div className="flex h-48 items-center justify-center bg-neutral-100">
                {item.imagePath ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={item.imagePath}
                    alt={item.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-xs uppercase tracking-wider text-muted">
                    Belum ada foto
                  </span>
                )}
              </div>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <h3 className="font-display text-lg font-bold text-black">
                    {item.name}
                  </h3>
                  {item.description && (
                    <p className="mt-1 text-sm text-muted">{item.description}</p>
                  )}
                  <p className="mt-2 text-xs text-muted">
                    Nomor seri:{" "}
                    <span className="font-medium text-black">
                      {item.serialNumber || "-"}
                    </span>
                  </p>
                </div>

                {isAdmin && (
                  <div className="mt-4 flex gap-2 border-t border-neutral-200 pt-3">
                    <Button
                      type="button"
                      variant="ghost"
                      className="flex-1"
                      onClick={() => startEdit(item)}
                    >
                      Ubah / Foto
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      disabled={deletingId === item.id}
                      onClick={() => void handleDelete(item)}
                    >
                      {deletingId === item.id ? "..." : "Hapus"}
                    </Button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
