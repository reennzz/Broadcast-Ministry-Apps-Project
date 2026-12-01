"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { errorMessage, useAuth, useGuard } from "@/components/auth-provider";
import { Button, Field, Notice, inputClass } from "@/components/ui";
import { api } from "@/lib/api";
import {
  LOCATION_LABELS,
  Location,
  Member,
  yearGroup,
} from "@/lib/labels";

type RoleFilter = "ALL" | "CAMPER" | "PIC" | "SWITCHER";
type StatusFilter = "ALL" | "ACTIVE" | "INACTIVE";

function statusToneClass(active: boolean) {
  return active
    ? "border-green-300 bg-green-50 text-green-700 focus:border-green-600"
    : "border-red-300 bg-red-50 text-red-700 focus:border-red-600";
}

type MemberFormState = {
  fullName: string;
  nickname: string;
  location: Location;
  canCamper: boolean;
  canSwitcher: boolean;
  isPic: boolean;
  active: boolean;
};

const EMPTY_FORM: MemberFormState = {
  fullName: "",
  nickname: "",
  location: "BOTH",
  canCamper: true,
  canSwitcher: false,
  isPic: false,
  active: true,
};

export default function AnggotaPage() {
  const auth = useAuth();
  const guard = useGuard();
  const isAdmin = auth.ready && Boolean(auth.username);
  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const [year, setYear] = useState(currentYear);
  const [members, setMembers] = useState<Member[]>([]);
  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState<"ALL" | Location>("ALL");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<MemberFormState>(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadMembers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await api<Member[]>(`/members?year=${year}`);
      setMembers(rows);
    } catch (err: unknown) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [year]);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return members.filter((member) => {
      if (isAdmin) {
        if (statusFilter === "ACTIVE" && !member.active) return false;
        if (statusFilter === "INACTIVE" && member.active) return false;
        if (roleFilter === "CAMPER" && !member.canCamper) return false;
        if (roleFilter === "PIC" && !member.isPic) return false;
        if (roleFilter === "SWITCHER" && !member.canSwitcher) return false;
      }
      if (locationFilter !== "ALL" && member.location !== locationFilter) {
        return false;
      }
      if (!term) return true;
      return (
        member.nickname.toLowerCase().includes(term) ||
        member.fullName.toLowerCase().includes(term)
      );
    });
  }, [members, isAdmin, statusFilter, locationFilter, roleFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visibleMembers = useMemo(
    () =>
      isAdmin
        ? filtered
        : filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filtered, isAdmin, currentPage, pageSize],
  );

  function startEdit(member: Member) {
    setEditingId(member.id);
    setForm({
      fullName: member.fullName,
      nickname: member.nickname,
      location: member.location,
      canCamper: member.canCamper,
      canSwitcher: member.canSwitcher,
      isPic: member.isPic,
      active: member.active,
    });
    setError(null);
    setStatusMessage(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setStatusMessage(null);
    try {
      if (editingId) {
        const updated = await api<Member>(`/members/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(form),
        });
        setMembers((prev) =>
          prev
            .map((item) =>
              item.id === updated.id
                ? {
                    ...updated,
                    yearCount:
                      year === currentYear ? updated.yearCount : item.yearCount,
                  }
                : item,
            )
            .sort((a, b) => a.nickname.localeCompare(b.nickname)),
        );
        setStatusMessage(`Data ${updated.nickname} diperbarui.`);
        resetForm();
      } else {
        const created = await api<Member>("/members", {
          method: "POST",
          body: JSON.stringify(form),
        });
        setMembers((prev) =>
          [...prev, created].sort((a, b) =>
            a.nickname.localeCompare(b.nickname),
          ),
        );
        setStatusMessage(`Anggota ${created.nickname} ditambahkan.`);
        resetForm();
      }
    } catch (err: unknown) {
      if (guard(err)) return;
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(member: Member, nextActive: boolean) {
    if (member.active === nextActive) return;
    setBusyMemberId(member.id);
    setError(null);
    setStatusMessage(null);
    try {
      const updated = await api<Member>(`/members/${member.id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: nextActive }),
      });
      setMembers((prev) =>
        prev.map((item) =>
          item.id === updated.id
            ? {
                ...updated,
                yearCount:
                  year === currentYear ? updated.yearCount : item.yearCount,
              }
            : item,
        ),
      );
      if (editingId === member.id) {
        setForm((prev) => ({ ...prev, active: updated.active }));
      }
      setStatusMessage(
        `Status ${updated.nickname} diubah menjadi ${updated.active ? "Aktif" : "Tidak Aktif"}.`,
      );
    } catch (err: unknown) {
      if (guard(err)) return;
      setError(errorMessage(err));
    } finally {
      setBusyMemberId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted">
            Tim Broadcast
          </p>
          <h1 className="font-display text-3xl font-bold text-black">
            Daftar Anggota
          </h1>
        </div>
        <label className="flex items-center gap-2 text-sm text-black">
          <span>Tahun hitungan:</span>
          <input
            type="number"
            min={2020}
            max={2100}
            value={year}
            onChange={(event) => {
              const next = Number(event.target.value);
              if (Number.isInteger(next) && next >= 2020 && next <= 2100) {
                setYear(next);
              }
            }}
            className={`${inputClass} w-24`}
          />
        </label>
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
              {editingId ? "Ubah Anggota" : "Tambah Anggota Baru"}
            </h2>
            {editingId && (
              <Button type="button" variant="ghost" onClick={resetForm}>
                Batal Ubah
              </Button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-3">
            <Field label="Nama Panggilan (Unik)">
              <input
                type="text"
                value={form.nickname}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, nickname: event.target.value }))
                }
                required
                maxLength={80}
                className={inputClass}
              />
            </Field>

            <Field label="Nama Lengkap">
              <input
                type="text"
                value={form.fullName}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, fullName: event.target.value }))
                }
                required
                maxLength={120}
                className={inputClass}
              />
            </Field>

          <Field label="Lokasi Pelayanan">
            <select
              value={form.location}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  location: event.target.value as Location,
                }))
              }
              className={inputClass}
            >
              <option value="BARAT">Barat</option>
              <option value="UTARA">Utara</option>
              <option value="BOTH">Keduanya</option>
            </select>
          </Field>

          <div className="flex flex-wrap items-center gap-5 sm:col-span-2">
            <label className="flex items-center gap-2 text-sm text-black">
              <input
                type="checkbox"
                checked={form.canCamper}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    canCamper: event.target.checked,
                  }))
                }
                className="h-4 w-4 accent-black"
              />
              Camper
            </label>
            <label className="flex items-center gap-2 text-sm text-black">
              <input
                type="checkbox"
                checked={form.canSwitcher}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    canSwitcher: event.target.checked,
                  }))
                }
                className="h-4 w-4 accent-black"
              />
              Switcher
            </label>
            <label className="flex items-center gap-2 text-sm text-black">
              <input
                type="checkbox"
                checked={form.isPic}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, isPic: event.target.checked }))
                }
                className="h-4 w-4 accent-black"
              />
              PIC
            </label>
            <div className="inline-flex items-center gap-1 rounded-full border border-line bg-neutral-50 p-0.5">
              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, active: true }))}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  form.active
                    ? "border border-green-300 bg-green-50 text-green-700"
                    : "text-muted hover:text-black"
                }`}
              >
                Aktif
              </button>
              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, active: false }))}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  !form.active
                    ? "border border-red-300 bg-red-50 text-red-700"
                    : "text-muted hover:text-black"
                }`}
              >
                Tidak Aktif
              </button>
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>
              {saving
                ? "Menyimpan..."
                : editingId
                  ? "Simpan Perubahan"
                  : "Tambah Anggota"}
            </Button>
          </div>
        </form>
      </section>
      )}

      <section className="rounded-2xl border border-line bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted">Lokasi Feast:</span>
            {(["ALL", "BARAT", "UTARA", "BOTH"] as const).map((loc) => (
              <button
                key={loc}
                type="button"
                onClick={() => {
                  setLocationFilter(loc);
                  setPage(1);
                }}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  locationFilter === loc
                    ? "bg-black text-white"
                    : "border border-line bg-white text-muted hover:text-black"
                }`}
              >
                {loc === "ALL" ? "Semua Lokasi" : LOCATION_LABELS[loc]}
              </button>
            ))}
          </div>

          {isAdmin && (
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { key: "ALL", label: "Semua Peran" },
                  { key: "CAMPER", label: "Camper" },
                  { key: "PIC", label: "PIC" },
                  { key: "SWITCHER", label: "Switcher" },
                ] as const
              ).map((role) => (
                <button
                  key={role.key}
                  type="button"
                  onClick={() => setRoleFilter(role.key)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                    roleFilter === role.key
                      ? "bg-black text-white"
                      : "border border-line bg-white text-muted hover:text-black"
                  }`}
                >
                  {role.label}
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            {isAdmin && (
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: "ALL", label: "Semua Status" },
                    { key: "ACTIVE", label: "Aktif" },
                    { key: "INACTIVE", label: "Tidak Aktif" },
                  ] as const
                ).map((item) => {
                  const active = statusFilter === item.key;
                  const activeClass =
                    item.key === "ACTIVE"
                      ? "border border-green-600 bg-green-600 text-white"
                      : item.key === "INACTIVE"
                        ? "border border-red-600 bg-red-600 text-white"
                        : "bg-black text-white";
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setStatusFilter(item.key)}
                      className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                        active
                          ? activeClass
                          : "border border-line bg-white text-muted hover:text-black"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            )}
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              aria-label="Cari nama"
              placeholder="Cari nama"
              className="rounded-lg border border-line bg-white px-3 py-1.5 text-sm text-foreground outline-none focus:border-black"
            />
          </div>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-muted">
            Memuat daftar anggota...
          </p>
        ) : filtered.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">
            Tidak ada anggota ditemukan.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
                  <th className="py-2.5 pr-4 font-medium">Nama</th>
                  <th className="py-2.5 pr-4 font-medium">Lokasi</th>
                  <th className="py-2.5 pr-4 font-medium">Kemampuan</th>
                  <th className="py-2.5 pr-4 font-medium">Layanan {year}</th>
                  <th className="py-2.5 pr-4 font-medium">Status</th>
                  {isAdmin && (
                    <th className="py-2.5 text-right font-medium">Aksi</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {visibleMembers.map((member) => {
                  const caps = [
                    member.isPic ? "PIC" : null,
                    member.canSwitcher ? "Switcher" : null,
                    member.canCamper ? "Camper" : null,
                  ].filter(Boolean);

                  return (
                    <tr key={member.id} className="hover:bg-neutral-50">
                      <td className="py-3 pr-4">
                        <p className="font-medium text-black">
                          {member.nickname}
                        </p>
                        {member.fullName !== member.nickname && (
                          <p className="text-xs text-muted">{member.fullName}</p>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-muted">
                        {LOCATION_LABELS[member.location]}
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex flex-wrap gap-1">
                          {caps.length > 0 ? (
                            caps.map((cap) => (
                              <span
                                key={cap}
                                className="rounded border border-neutral-300 bg-neutral-100 px-2 py-0.5 text-xs text-black"
                              >
                                {cap}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-muted">-</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 pr-4">
                        <span className="font-medium text-black">
                          {member.yearCount} kali
                        </span>{" "}
                        <span className="text-xs text-muted">
                          ({yearGroup(member.yearCount)})
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        {isAdmin ? (
                          <select
                            aria-label={`Status ${member.nickname}`}
                            value={member.active ? "ACTIVE" : "INACTIVE"}
                            disabled={busyMemberId === member.id}
                            onChange={(event) =>
                              void handleStatusChange(
                                member,
                                event.target.value === "ACTIVE",
                              )
                            }
                            className={`cursor-pointer rounded-full border px-2.5 py-0.5 text-xs font-medium outline-none transition disabled:cursor-not-allowed disabled:opacity-60 ${statusToneClass(
                              member.active,
                            )}`}
                          >
                            <option
                              value="ACTIVE"
                              className="bg-white text-green-700"
                            >
                              Aktif
                            </option>
                            <option
                              value="INACTIVE"
                              className="bg-white text-red-700"
                            >
                              Tidak Aktif
                            </option>
                          </select>
                        ) : (
                          <span
                            className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusToneClass(
                              member.active,
                            )}`}
                          >
                            {member.active ? "Aktif" : "Tidak Aktif"}
                          </span>
                        )}
                      </td>
                      {isAdmin && (
                        <td className="py-3 text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            onClick={() => startEdit(member)}
                          >
                            Ubah
                          </Button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {!isAdmin && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-xs text-muted">
                <div className="flex flex-wrap items-center gap-3">
                  <span>
                    Menampilkan {(currentPage - 1) * pageSize + 1}–
                    {Math.min(currentPage * pageSize, filtered.length)} dari{" "}
                    {filtered.length} anggota
                  </span>
                  <label className="flex items-center gap-1.5">
                    <span>Per halaman:</span>
                    <select
                      aria-label="Jumlah data per halaman"
                      value={pageSize}
                      onChange={(event) => {
                        setPageSize(Number(event.target.value));
                        setPage(1);
                      }}
                      className="rounded-lg border border-line bg-white px-2 py-1 text-xs text-black outline-none focus:border-black"
                    >
                      <option value={10}>10</option>
                      <option value={20}>20</option>
                      <option value={50}>50</option>
                    </select>
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    variant="ghost"
                    className="px-2.5 py-1 text-xs"
                    disabled={currentPage <= 1}
                    onClick={() => setPage(currentPage - 1)}
                  >
                    Sebelumnya
                  </Button>
                  {Array.from({ length: totalPages }, (_, index) => index + 1).map(
                    (pageNum) => (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => setPage(pageNum)}
                        className={`min-w-7 rounded-lg px-2 py-1 text-xs font-medium transition ${
                          pageNum === currentPage
                            ? "bg-black text-white"
                            : "border border-line bg-white text-muted hover:text-black"
                        }`}
                      >
                        {pageNum}
                      </button>
                    ),
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    className="px-2.5 py-1 text-xs"
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage(currentPage + 1)}
                  >
                    Berikutnya
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
