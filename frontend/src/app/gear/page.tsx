"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { errorMessage, useAuth, useGuard } from "@/components/auth-provider";
import {
  Button,
  Field,
  Notice,
  SearchField,
  inputClass,
} from "@/components/ui";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { api } from "@/lib/api";
import { downloadGearImage } from "@/lib/gear-image";
import { GearItem } from "@/lib/labels";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export default function GearPage() {
  const auth = useAuth();
  const guard = useGuard();
  const isFullAdmin = auth.ready && auth.role === "ADMIN";
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [items, setItems] = useState<GearItem[]>([]);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<GearItem | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<GearItem | null>(null);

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

  function startCreate() {
    resetForm();
    setError(null);
    setStatusMessage(null);
    setModalOpen(true);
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
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;
    setModalOpen(false);
    resetForm();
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
      setModalOpen(false);
      resetForm();
    } catch (err: unknown) {
      if (guard(err)) return;
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!confirmDelete) return;
    const item = confirmDelete;
    setDeletingId(item.id);
    setError(null);
    setStatusMessage(null);
    try {
      await api(`/gear/${item.id}`, { method: "DELETE" });
      setItems((prev) => prev.filter((row) => row.id !== item.id));
      if (editing?.id === item.id) {
        setModalOpen(false);
        resetForm();
      }
      setConfirmDelete(null);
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
          {isFullAdmin && (
            <Button
              type="button"
              variant="ghost"
              disabled={downloading || loading || filtered.length === 0}
              onClick={() => void handleDownloadImage()}
            >
              {downloading ? "Menyiapkan Gambar..." : "Download Gambar Gear"}
            </Button>
          )}
          <SearchField
            value={search}
            onChange={setSearch}
            placeholder="Cari gear atau nomor seri..."
          />
          {isFullAdmin && (
            <Button type="button" onClick={startCreate}>
              Tambah Gear
            </Button>
          )}
        </div>
      </div>

      {error && <Notice>{error}</Notice>}
      {statusMessage && <Notice variant="success">{statusMessage}</Notice>}

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-line bg-white p-10 text-muted">
          <Spinner className="size-6" />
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

                {isFullAdmin && (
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
                      onClick={() => setConfirmDelete(item)}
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

      {isFullAdmin && modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gear-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-line bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-line pb-3">
              <div>
                <h2
                  id="gear-modal-title"
                  className="font-display text-lg font-bold text-black"
                >
                  {editing ? `Ubah Gear: ${editing.name}` : "Tambah Gear Baru"}
                </h2>
                <p className="text-xs text-muted">
                  Lengkapi detail peralatan, nomor seri, dan foto gear.
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup modal"
                disabled={saving}
                onClick={closeModal}
                className="cursor-pointer rounded-md p-1 text-muted hover:bg-neutral-100 hover:text-black disabled:cursor-not-allowed disabled:opacity-50"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <Field label="Nama Gear">
                <input
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  maxLength={120}
                  autoFocus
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
                <div>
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

              <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
                {isFullAdmin && saving && (
                  <Badge variant={editing ? "secondary" : "outline"}>
                    <Spinner data-icon="inline-start" />
                    {editing ? "Updating" : "Processing"}
                  </Badge>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  disabled={saving}
                  onClick={closeModal}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving
                    ? "Menyimpan..."
                    : editing
                      ? "Simpan Perubahan"
                      : "Tambah Gear"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isFullAdmin && confirmDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gear-delete-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget && !deletingId) {
              setConfirmDelete(null);
            }
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-line pb-3">
              <h2
                id="gear-delete-modal-title"
                className="font-display text-lg font-bold text-black"
              >
                Konfirmasi Hapus Gear
              </h2>
              <button
                type="button"
                aria-label="Tutup popup"
                disabled={Boolean(deletingId)}
                onClick={() => setConfirmDelete(null)}
                className="cursor-pointer rounded-md p-1 text-muted hover:bg-neutral-100 hover:text-black disabled:cursor-not-allowed disabled:opacity-50"
              >
                ✕
              </button>
            </div>

            <p className="mt-4 text-sm text-foreground">
              Apakah Anda yakin ingin menghapus gear{" "}
              <span className="font-semibold text-black">
                &ldquo;{confirmDelete.name}&rdquo;
              </span>
              ? Tindakan ini tidak dapat dibatalkan.
            </p>

            <div className="mt-6 flex justify-end gap-2 border-t border-line pt-4">
              <Button
                type="button"
                variant="ghost"
                disabled={Boolean(deletingId)}
                onClick={() => setConfirmDelete(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="danger"
                disabled={Boolean(deletingId)}
                onClick={() => void handleConfirmDelete()}
              >
                {deletingId ? "Menghapus..." : "Ya, Hapus"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
