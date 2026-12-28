"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { errorMessage, useAuth, useGuard } from "@/components/auth-provider";
import {
  Button,
  Field,
  FilterPill,
  Notice,
  SearchField,
  inputClass,
} from "@/components/ui";
import { Button as ShadcnButton } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Trash2, X } from "lucide-react";
import { api } from "@/lib/api";
import {
  LOCATION_LABELS,
  Location,
  Member,
  allowedLocationsForRole,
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
  const isLoggedIn = auth.ready && Boolean(auth.username);
  const canManageMembers = auth.ready && auth.role === "ADMIN";
  const canViewMemberDetails = isLoggedIn;
  const allowedLocations = useMemo(
    () => (auth.ready ? allowedLocationsForRole(auth.role) : null),
    [auth.ready, auth.role],
  );
  const locationOptions = useMemo<readonly ("ALL" | Location)[]>(() => {
    if (!allowedLocations) return ["ALL", "BARAT", "UTARA", "BOTH"];
    return ["ALL", ...allowedLocations];
  }, [allowedLocations]);
  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const [year, setYear] = useState(currentYear);
  const [members, setMembers] = useState<Member[]>([]);
  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState<"ALL" | Location>("ALL");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<MemberFormState>(EMPTY_FORM);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteSearch, setDeleteSearch] = useState("");
  const [selectedDeleteIds, setSelectedDeleteIds] = useState<string[]>([]);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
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

  const activeLocationFilter = locationOptions.includes(locationFilter)
    ? locationFilter
    : "ALL";

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return members.filter((member) => {
      if (allowedLocations && !allowedLocations.includes(member.location)) {
        return false;
      }
      if (canViewMemberDetails) {
        if (statusFilter === "ACTIVE" && !member.active) return false;
        if (statusFilter === "INACTIVE" && member.active) return false;
        if (roleFilter === "CAMPER" && !member.canCamper) return false;
        if (roleFilter === "PIC" && !member.isPic) return false;
        if (roleFilter === "SWITCHER" && !member.canSwitcher) return false;
      }
      if (
        activeLocationFilter !== "ALL" &&
        member.location !== activeLocationFilter
      ) {
        return false;
      }
      if (!term) return true;
      return (
        member.nickname.toLowerCase().includes(term) ||
        member.fullName.toLowerCase().includes(term)
      );
    });
  }, [
    members,
    canViewMemberDetails,
    allowedLocations,
    statusFilter,
    activeLocationFilter,
    roleFilter,
    search,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visibleMembers = useMemo(
    () =>
      filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filtered, currentPage, pageSize],
  );

  function startCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError(null);
    setStatusMessage(null);
    setModalOpen(true);
  }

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
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;
    setModalOpen(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  const deleteCandidates = useMemo(() => {
    const term = deleteSearch.trim().toLowerCase();
    return members.filter((member) => {
      if (!term) return true;
      return (
        member.nickname.toLowerCase().includes(term) ||
        member.fullName.toLowerCase().includes(term)
      );
    });
  }, [members, deleteSearch]);

  const selectedMembers = useMemo(() => {
    const idSet = new Set(selectedDeleteIds);
    return members.filter((member) => idSet.has(member.id));
  }, [members, selectedDeleteIds]);

  const allDeleteCandidatesSelected =
    deleteCandidates.length > 0 &&
    deleteCandidates.every((member) => selectedDeleteIds.includes(member.id));
  const someDeleteCandidatesSelected = deleteCandidates.some((member) =>
    selectedDeleteIds.includes(member.id),
  );

  function openDeleteModal() {
    setDeleteSearch("");
    setSelectedDeleteIds([]);
    setConfirmDeleteOpen(false);
    setError(null);
    setStatusMessage(null);
    setDeleteModalOpen(true);
  }

  function closeDeleteModal() {
    if (deleting) return;
    setConfirmDeleteOpen(false);
    setDeleteModalOpen(false);
    setSelectedDeleteIds([]);
    setDeleteSearch("");
  }

  function toggleDeleteMember(memberId: string) {
    setSelectedDeleteIds((prev) =>
      prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId],
    );
  }

  function toggleSelectAllDeleteCandidates(checked: boolean) {
    const candidateIds = deleteCandidates.map((member) => member.id);
    if (checked) {
      setSelectedDeleteIds((prev) =>
        Array.from(new Set([...prev, ...candidateIds])),
      );
    } else {
      const candidateSet = new Set(candidateIds);
      setSelectedDeleteIds((prev) =>
        prev.filter((id) => !candidateSet.has(id)),
      );
    }
  }

  async function handleConfirmDelete() {
    if (selectedDeleteIds.length === 0) return;
    setDeleting(true);
    setError(null);
    setStatusMessage(null);
    try {
      await Promise.all(
        selectedDeleteIds.map((id) =>
          api<{ id: string; deleted: boolean }>(`/members/${id}`, {
            method: "DELETE",
          }),
        ),
      );
      const removedSet = new Set(selectedDeleteIds);
      const removedCount = selectedDeleteIds.length;
      setMembers((prev) => prev.filter((member) => !removedSet.has(member.id)));
      setStatusMessage(`${removedCount} anggota berhasil dihapus.`);
      setConfirmDeleteOpen(false);
      setDeleteModalOpen(false);
      setSelectedDeleteIds([]);
      setDeleteSearch("");
    } catch (err: unknown) {
      if (guard(err)) return;
      setError(errorMessage(err));
      setConfirmDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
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
        setModalOpen(false);
        setEditingId(null);
        setForm(EMPTY_FORM);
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
        setModalOpen(false);
        setEditingId(null);
        setForm(EMPTY_FORM);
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
        {(canViewMemberDetails || canManageMembers) && (
          <div className="flex flex-wrap items-center gap-3">
            {canViewMemberDetails && (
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
            )}
            {canManageMembers && (
              <>
                <ShadcnButton
                  type="button"
                  variant="destructive"
                  onClick={openDeleteModal}
                >
                  <Trash2 aria-hidden="true" />
                  Hapus Anggota
                </ShadcnButton>
                <Button type="button" onClick={startCreate}>
                  Tambah Anggota
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      {error && <Notice>{error}</Notice>}
      {statusMessage && <Notice variant="success">{statusMessage}</Notice>}

      <section className="rounded-2xl border border-line bg-white p-5">
        <div className="space-y-3 border-b border-line pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SearchField
              value={search}
              onChange={(next) => {
                setSearch(next);
                setPage(1);
              }}
              ariaLabel="Cari nama"
              placeholder="Cari nama..."
            />
            <div className="flex items-center gap-2 text-xs text-muted">
              <span className="tabular-nums">{filtered.length} anggota</span>
              {(activeLocationFilter !== "ALL" ||
                (canViewMemberDetails &&
                  (roleFilter !== "ALL" || statusFilter !== "ALL")) ||
                search.trim() !== "") && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setLocationFilter("ALL");
                    setRoleFilter("ALL");
                    setStatusFilter("ALL");
                    setSearch("");
                    setPage(1);
                  }}
                >
                  Reset Filter
                </Button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-medium text-muted">
                Lokasi:
              </span>
              {locationOptions.map((loc) => (
                <FilterPill
                  key={loc}
                  active={activeLocationFilter === loc}
                  onClick={() => {
                    setLocationFilter(loc);
                    setPage(1);
                  }}
                >
                  {loc === "ALL" ? "Semua Lokasi" : LOCATION_LABELS[loc]}
                </FilterPill>
              ))}
            </div>

            {canViewMemberDetails && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs font-medium text-muted">
                  Peran:
                </span>
                {(
                  [
                    { key: "ALL", label: "Semua Peran" },
                    { key: "CAMPER", label: "Camper" },
                    { key: "PIC", label: "PIC" },
                    { key: "SWITCHER", label: "Switcher" },
                  ] as const
                ).map((role) => (
                  <FilterPill
                    key={role.key}
                    active={roleFilter === role.key}
                    onClick={() => {
                      setRoleFilter(role.key);
                      setPage(1);
                    }}
                  >
                    {role.label}
                  </FilterPill>
                ))}
              </div>
            )}

            {canViewMemberDetails && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs font-medium text-muted">
                  Status:
                </span>
                {(
                  [
                    { key: "ALL", label: "Semua Status" },
                    { key: "ACTIVE", label: "Aktif" },
                    { key: "INACTIVE", label: "Tidak Aktif" },
                  ] as const
                ).map((item) => (
                  <FilterPill
                    key={item.key}
                    active={statusFilter === item.key}
                    onClick={() => {
                      setStatusFilter(item.key);
                      setPage(1);
                    }}
                  >
                    {item.label}
                  </FilterPill>
                ))}
              </div>
            )}
          </div>
        </div>

        {loading || !auth.ready ? (
          <div className="flex items-center justify-center py-8 text-muted">
            <Spinner className="size-6" />
          </div>
        ) : filtered.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">
            Tidak ada anggota ditemukan.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table
              className={`w-full border-collapse text-left text-sm ${
                canViewMemberDetails ? "min-w-[640px]" : "min-w-[420px]"
              }`}
            >
              <thead>
                <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
                  <th className="py-2.5 pr-4 font-medium">Nama</th>
                  <th className="py-2.5 pr-4 font-medium">Lokasi</th>
                  <th className="py-2.5 pr-4 font-medium">Kemampuan</th>
                  {canViewMemberDetails && (
                    <>
                      <th className="py-2.5 pr-4 font-medium">
                        Layanan {year}
                      </th>
                      <th className="py-2.5 pr-4 font-medium">Status</th>
                    </>
                  )}
                  {canManageMembers && (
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
                      {canViewMemberDetails && (
                        <>
                          <td className="py-3 pr-4">
                            <span className="font-medium text-black">
                              {member.yearCount} kali
                            </span>{" "}
                            <span className="text-xs text-muted">
                              ({yearGroup(member.yearCount)})
                            </span>
                          </td>
                          <td className="py-3 pr-4">
                            {canManageMembers ? (
                              <div className="flex flex-wrap items-center gap-2">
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
                                {busyMemberId === member.id && (
                                  <Badge variant="secondary">
                                    <Spinner data-icon="inline-start" />
                                    Updating
                                  </Badge>
                                )}
                              </div>
                            ) : (
                              <span
                                className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusToneClass(
                                  member.active,
                                )}`}
                              >
                                {member.active ? "Aktif" : "Tidak Aktif"}
                              </span>
                            )}
                          </td>
                        </>
                      )}
                      {canManageMembers && (
                        <td className="py-3 text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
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
                      className="h-8 rounded-lg border border-line bg-white px-2 text-xs text-black outline-none focus:border-black"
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
                    size="sm"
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
                        aria-current={pageNum === currentPage ? "page" : undefined}
                        onClick={() => setPage(pageNum)}
                        className={`inline-flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-lg px-2 text-xs font-medium tabular-nums transition outline-none focus-visible:ring-2 focus-visible:ring-black/25 ${
                          pageNum === currentPage
                            ? "bg-black text-white"
                            : "border border-line bg-white text-muted hover:border-neutral-400 hover:text-black"
                        }`}
                      >
                        {pageNum}
                      </button>
                    ),
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage(currentPage + 1)}
                  >
                    Berikutnya
                  </Button>
                </div>
              </div>
          </div>
        )}
      </section>

      {canManageMembers && modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="member-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <div className="w-full max-w-lg rounded-2xl border border-line bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-line pb-3">
              <div>
                <h2
                  id="member-modal-title"
                  className="font-display text-lg font-bold text-black"
                >
                  {editingId ? "Ubah Anggota" : "Tambah Anggota Baru"}
                </h2>
                <p className="text-xs text-muted">
                  Lengkapi data anggota, lokasi pelayanan, kemampuan, dan
                  status.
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
              <Field label="Nama Panggilan (Unik)">
                <input
                  type="text"
                  value={form.nickname}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      nickname: event.target.value,
                    }))
                  }
                  required
                  maxLength={80}
                  autoFocus
                  className={inputClass}
                />
              </Field>

              <Field label="Nama Lengkap">
                <input
                  type="text"
                  value={form.fullName}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      fullName: event.target.value,
                    }))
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

              <div className="space-y-2">
                <span className="block text-sm font-medium text-ink">
                  Kemampuan
                </span>
                <div className="flex flex-wrap items-center gap-5">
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
                        setForm((prev) => ({
                          ...prev,
                          isPic: event.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-black"
                    />
                    PIC
                  </label>
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-sm font-medium text-ink">
                  Status
                </span>
                <div className="inline-flex items-center gap-1 rounded-full border border-line bg-neutral-50 p-0.5">
                  <button
                    type="button"
                    aria-pressed={form.active}
                    onClick={() =>
                      setForm((prev) => ({ ...prev, active: true }))
                    }
                    className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition outline-none focus-visible:ring-2 focus-visible:ring-black/25 ${
                      form.active
                        ? "border border-green-300 bg-green-50 text-green-700"
                        : "text-muted hover:text-black"
                    }`}
                  >
                    Aktif
                  </button>
                  <button
                    type="button"
                    aria-pressed={!form.active}
                    onClick={() =>
                      setForm((prev) => ({ ...prev, active: false }))
                    }
                    className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition outline-none focus-visible:ring-2 focus-visible:ring-black/25 ${
                      !form.active
                        ? "border border-red-300 bg-red-50 text-red-700"
                        : "text-muted hover:text-black"
                    }`}
                  >
                    Tidak Aktif
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
                {canManageMembers && saving && (
                  <Badge variant={editingId ? "secondary" : "outline"}>
                    <Spinner data-icon="inline-start" />
                    {editingId ? "Updating" : "Processing"}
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
                    : editingId
                      ? "Simpan Perubahan"
                      : "Tambah Anggota"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {canManageMembers && deleteModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-member-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeDeleteModal();
          }}
        >
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-line bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-line pb-3">
              <div>
                <h2
                  id="delete-member-modal-title"
                  className="font-display text-lg font-bold text-black"
                >
                  Hapus Anggota
                </h2>
                <p className="text-xs text-muted">
                  Pilih anggota yang ingin dihapus dari daftar di bawah ini.
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup modal"
                disabled={deleting}
                onClick={closeDeleteModal}
                className="cursor-pointer rounded-md p-1 text-muted hover:bg-neutral-100 hover:text-black disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <SearchField
                value={deleteSearch}
                onChange={setDeleteSearch}
                ariaLabel="Cari anggota untuk dihapus"
                placeholder="Cari nama..."
              />
              <span className="text-xs text-muted tabular-nums">
                {selectedDeleteIds.length} dipilih
              </span>
            </div>

            <div className="mt-4 min-h-0 flex-1 overflow-y-auto rounded-lg border border-neutral-200">
              {deleteCandidates.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted">
                  Tidak ada anggota ditemukan.
                </p>
              ) : (
                <Table>
                  <TableHeader className="sticky top-0 z-10 bg-white">
                    <TableRow className="hover:bg-white">
                      <TableHead className="w-10">
                        <Checkbox
                          aria-label="Pilih semua anggota"
                          checked={
                            allDeleteCandidatesSelected
                              ? true
                              : someDeleteCandidatesSelected
                                ? "indeterminate"
                                : false
                          }
                          onCheckedChange={toggleSelectAllDeleteCandidates}
                        />
                      </TableHead>
                      <TableHead>Nama</TableHead>
                      <TableHead>Lokasi</TableHead>
                      <TableHead>Peran</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {deleteCandidates.map((member) => {
                      const isSelected = selectedDeleteIds.includes(member.id);
                      const roleText =
                        [
                          member.isPic ? "PIC" : null,
                          member.canSwitcher ? "Switcher" : null,
                          member.canCamper ? "Camper" : null,
                        ]
                          .filter(Boolean)
                          .join(", ") || "-";

                      return (
                        <TableRow
                          key={member.id}
                          data-state={isSelected ? "selected" : undefined}
                          onClick={() => toggleDeleteMember(member.id)}
                          className="cursor-pointer"
                        >
                          <TableCell
                            className="w-10"
                            onClick={(event) => event.stopPropagation()}
                          >
                            <Checkbox
                              aria-label={`Pilih ${member.nickname}`}
                              checked={isSelected}
                              onCheckedChange={() =>
                                toggleDeleteMember(member.id)
                              }
                            />
                          </TableCell>
                          <TableCell>
                            <div className="font-medium text-neutral-900">
                              {member.nickname}
                            </div>
                            {member.fullName !== member.nickname && (
                              <div className="text-xs text-neutral-500">
                                {member.fullName}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-neutral-600">
                            {LOCATION_LABELS[member.location]}
                          </TableCell>
                          <TableCell className="text-neutral-700">
                            {roleText}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
              <ShadcnButton
                type="button"
                variant="outline"
                disabled={deleting}
                onClick={closeDeleteModal}
              >
                Batal
              </ShadcnButton>
              <ShadcnButton
                type="button"
                variant="destructive"
                disabled={selectedDeleteIds.length === 0 || deleting}
                onClick={() => setConfirmDeleteOpen(true)}
              >
                <Trash2 aria-hidden="true" />
                {selectedDeleteIds.length > 0
                  ? `Hapus (${selectedDeleteIds.length})`
                  : "Hapus"}
              </ShadcnButton>
            </div>
          </div>
        </div>
      )}

      <AlertDialog
        open={canManageMembers && confirmDeleteOpen}
        onOpenChange={(open) => {
          if (!deleting) setConfirmDeleteOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Konfirmasi Hapus Anggota</AlertDialogTitle>
            <AlertDialogDescription>
              {selectedMembers.length === 1
                ? `Apakah Anda yakin ingin menghapus anggota ${selectedMembers[0].nickname}${
                    selectedMembers[0].fullName !== selectedMembers[0].nickname
                      ? ` (${selectedMembers[0].fullName})`
                      : ""
                  }? Tindakan ini tidak dapat dibatalkan.`
                : `Apakah Anda yakin ingin menghapus ${selectedMembers.length} anggota (${selectedMembers
                    .map((member) => member.nickname)
                    .join(", ")})? Tindakan ini tidak dapat dibatalkan.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={deleting}
              onClick={() => setConfirmDeleteOpen(false)}
            >
              Batal
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
            >
              {deleting ? "Menghapus..." : "Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
