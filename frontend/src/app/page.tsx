"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { errorMessage, useAuth, useGuard } from "@/components/auth-provider";
import {
  Button,
  FilterPill,
  MonthField,
  Notice,
  SearchField,
  buttonStyles,
} from "@/components/ui";
import { toast } from "sonner";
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
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { Spinner } from "@/components/ui/spinner";
import { api } from "@/lib/api";
import {
  CAPABILITY_BADGE_CLASSES,
  DashboardData,
  LOCATION_LABELS,
  Location,
  Member,
  SyncSpreadsheetResult,
  allowedLocationsForRole,
  yearGroup,
} from "@/lib/labels";
import { downloadDashboardSummary } from "@/lib/dashboard-summary";

type LocationFilter = "ALL" | Location;
type GroupFilter = "ALL" | "ZERO" | "UP_TO_FIVE" | "MORE_THAN_FIVE";

const PAGE_SIZE = 10;

function getPageItems(current: number, total: number): (number | "ellipsis")[] {
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  if (current <= 3) {
    return [1, 2, 3, "ellipsis"];
  }
  if (current >= total - 2) {
    return ["ellipsis", total - 2, total - 1, total];
  }
  return ["ellipsis", current - 1, current, current + 1, "ellipsis"];
}

function matchesGroup(member: Member, group: GroupFilter) {
  if (group === "ALL") return true;
  if (group === "ZERO") return member.yearCount === 0;
  if (group === "UP_TO_FIVE") {
    return member.yearCount >= 1 && member.yearCount <= 5;
  }
  return member.yearCount > 5;
}

function groupBadgeClass(count: number) {
  if (count <= 0) return "border-neutral-300 bg-white text-neutral-700";
  if (count <= 5) return "border-neutral-400 bg-neutral-100 text-black";
  return "border-black bg-black text-white";
}

export default function DashboardPage() {
  const auth = useAuth();
  const guard = useGuard();
  const isAdmin = auth.ready && Boolean(auth.username);
  const isFullAdmin = auth.ready && auth.role === "ADMIN";
  const isPic =
    auth.ready &&
    (auth.role === "PIC Barat" || auth.role === "PIC Utara");
  const allowedLocations = useMemo(
    () => (auth.ready ? allowedLocationsForRole(auth.role) : null),
    [auth.ready, auth.role],
  );
  const locationOptions = useMemo<readonly LocationFilter[]>(() => {
    if (!allowedLocations) return ["ALL", "BARAT", "UTARA", "BOTH"];
    return ["ALL", ...allowedLocations];
  }, [allowedLocations]);
  const now = useMemo(() => new Date(), []);
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [locationFilter, setLocationFilter] = useState<LocationFilter>("ALL");
  const [groupFilter, setGroupFilter] = useState<GroupFilter>("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [confirmSyncOpen, setConfirmSyncOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [dlError, setDlError] = useState<string | null>(null);
  const [dlSuccess, setDlSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setDlError(null);
    setDlSuccess(null);
    api<DashboardData>(`/dashboard?year=${year}&month=${month}`)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [year, month, auth.ready, auth.role]);

  const activeLocationFilter = locationOptions.includes(locationFilter)
    ? locationFilter
    : "ALL";

  const filteredMembers = useMemo(() => {
    if (!data) return [];
    const term = search.trim().toLowerCase();
    return data.members.filter((member) => {
      if (allowedLocations && !allowedLocations.includes(member.location)) {
        return false;
      }
      if (
        activeLocationFilter !== "ALL" &&
        member.location !== activeLocationFilter
      ) {
        return false;
      }
      if (isAdmin && !matchesGroup(member, groupFilter)) return false;
      if (!term) return true;
      return (
        member.nickname.toLowerCase().includes(term) ||
        member.fullName.toLowerCase().includes(term)
      );
    });
  }, [
    data,
    isAdmin,
    allowedLocations,
    activeLocationFilter,
    groupFilter,
    search,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredMembers.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedMembers = useMemo(
    () =>
      filteredMembers.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredMembers, safePage],
  );
  const pageItems = useMemo(
    () => getPageItems(safePage, totalPages),
    [safePage, totalPages],
  );

  const maxMonthCount = useMemo(
    () =>
      Math.max(1, ...filteredMembers.map((member) => member.monthCount ?? 0)),
    [filteredMembers],
  );
  const maxYearCount = useMemo(
    () => Math.max(1, ...filteredMembers.map((member) => member.yearCount)),
    [filteredMembers],
  );

  const monthLabel = useMemo(
    () =>
      new Intl.DateTimeFormat("id-ID", {
        month: "long",
        year: "numeric",
      }).format(new Date(year, month - 1, 1)),
    [year, month],
  );

  async function handleSynchronize() {
    setSyncing(true);
    setDlError(null);
    setDlSuccess(null);
    const toastId = toast.loading("Syncing");
    try {
      const result = await api<SyncSpreadsheetResult>(
        `/dashboard/sync?year=${year}&month=${month}`,
        { method: "POST" },
      );
      setData(result.dashboard);
      const { stats } = result;
      const memberChanges =
        stats.membersAdded > 0 || stats.membersUpdated > 0
          ? `${stats.totalMembers} anggota (+${stats.membersAdded} baru, ${stats.membersUpdated} diperbarui)`
          : `${stats.totalMembers} anggota`;
      setDlSuccess(
        `Sinkronisasi sheet List dan Schedule berhasil: ${memberChanges}, ${stats.scheduleDatesSynced} tanggal jadwal (${stats.slotsSynced} slot).`,
      );
    } catch (err: unknown) {
      if (guard(err)) return;
      setDlError(errorMessage(err));
    } finally {
      toast.dismiss(toastId);
      setSyncing(false);
    }
  }

  async function handleDownloadMonthlyReport() {
    setDownloading(true);
    setDlError(null);
    setDlSuccess(null);
    try {
      const reportData =
        data &&
        data.year === year &&
        data.month === month &&
        data.feastDates !== undefined
          ? data
          : await api<DashboardData>(`/dashboard?year=${year}&month=${month}`);
      if (reportData !== data) {
        setData(reportData);
      }
      await downloadDashboardSummary(reportData);
      setDlSuccess(
        `Gambar Monthly Report ${monthLabel} (1 halaman, ${reportData.members.length} anggota) berhasil diunduh.`,
      );
    } catch (err: unknown) {
      setDlError(errorMessage(err));
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted">
            Serving Summary
          </p>
          <h1 className="font-display text-3xl font-bold text-black">
            Dashboard {monthLabel}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MonthField
            year={year}
            month={month}
            onChange={(nextYear, nextMonth) => {
              setYear(nextYear);
              setMonth(nextMonth);
              setPage(1);
            }}
          />
          {isFullAdmin && !isPic && (
            <Button
              type="button"
              variant="ghost"
              disabled={syncing || downloading || loading}
              onClick={() => setConfirmSyncOpen(true)}
            >
              {syncing ? "Synchronizing..." : "Synchronize"}
            </Button>
          )}
          {isFullAdmin && !isPic && (
            <Button
              type="button"
              disabled={downloading || syncing || loading}
              onClick={() => void handleDownloadMonthlyReport()}
            >
              {downloading
                ? "Menyiapkan Report..."
                : "Download Monthly Report"}
            </Button>
          )}
          <Link href="/jadwal" className={buttonStyles({ variant: "ghost" })}>
            Buka Jadwal
          </Link>
        </div>
      </div>

      {error && <Notice>{error}</Notice>}
      {dlError && <Notice>{dlError}</Notice>}
      {dlSuccess && <Notice variant="success">{dlSuccess}</Notice>}

      <section
        className={`grid gap-4 sm:grid-cols-2 ${
          isAdmin ? "lg:grid-cols-3" : ""
        }`}
      >
        <div className="rounded-2xl border border-line bg-white p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            {isAdmin ? "Jumlah Feast" : "Jumlah Feast Bulan Ini"}
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-black">
            {data ? data.summary.serviceCount : "-"}
          </p>
          <p className="mt-1 text-xs text-muted">
            Tanggal terjadwal di bulan ini
          </p>
        </div>

        {!isAdmin && (
          <div className="rounded-2xl border border-line bg-white p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-muted">
              Jumlah Feast Tahun {year}
            </p>
            <p className="mt-2 font-display text-3xl font-bold text-black">
              {data ? data.summary.yearServiceCount : "-"}
            </p>
            <p className="mt-1 text-xs text-muted">
              Tanggal terjadwal di tahun {year}
            </p>
          </div>
        )}

        {isAdmin && (
          <>
            <div className="rounded-2xl border border-line bg-white p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-muted">
                Belum Melayani Bulan Ini
              </p>
              <p className="mt-2 font-display text-3xl font-bold text-black">
                {data ? data.summary.belumMelayaniBulanIni : "-"}
              </p>
              <p className="mt-1 text-xs text-muted">
                Dari {data ? data.members.length : 0} anggota aktif
              </p>
            </div>

            <div className="rounded-2xl border border-line bg-white p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-muted">
                Kelompok Tahun {year}
              </p>
              <div className="mt-2 space-y-1 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted">Belum pernah (0)</span>
                  <span className="font-semibold text-black">
                    {data ? data.summary.belumPernah : "-"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted">Sampai 5 kali (1–5)</span>
                  <span className="font-semibold text-black">
                    {data ? data.summary.sampaiLima : "-"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted">Lebih dari 5</span>
                  <span className="font-semibold text-black">
                    {data ? data.summary.lebihDariLima : "-"}
                  </span>
                </div>
              </div>
            </div>
          </>
        )}
      </section>

      {isAdmin && (
      <section className="rounded-2xl border border-line bg-white p-5">
        <div className="space-y-3 border-b border-line pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SearchField
              value={search}
              onChange={(nextSearch) => {
                setSearch(nextSearch);
                setPage(1);
              }}
              placeholder="Cari nama anggota..."
            />
            <div className="flex items-center gap-2 text-xs text-muted">
              <span className="tabular-nums">
                {filteredMembers.length} anggota
              </span>
              {(activeLocationFilter !== "ALL" ||
                groupFilter !== "ALL" ||
                search.trim() !== "") && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setLocationFilter("ALL");
                    setGroupFilter("ALL");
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

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-medium text-muted">
                Kelompok:
              </span>
              {(
                [
                  { key: "ALL", label: "Semua Kelompok" },
                  { key: "ZERO", label: "Belum pernah" },
                  { key: "UP_TO_FIVE", label: "Sampai 5 kali" },
                  { key: "MORE_THAN_FIVE", label: "Lebih dari 5" },
                ] as const
              ).map((item) => (
                <FilterPill
                  key={item.key}
                  active={groupFilter === item.key}
                  onClick={() => {
                    setGroupFilter(item.key);
                    setPage(1);
                  }}
                >
                  {item.label}
                </FilterPill>
              ))}
            </div>
          </div>
        </div>

        {loading && !data ? (
          <div className="flex items-center justify-center py-10 text-muted">
            <Spinner className="size-6" />
          </div>
        ) : filteredMembers.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted">
            Tidak ada anggota yang cocok dengan filter ini.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table
              className={`w-full border-collapse text-left text-sm ${
                isAdmin ? "min-w-[680px]" : "min-w-[420px]"
              }`}
            >
              <thead>
                <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
                  <th className="py-2.5 pr-4 font-medium">Anggota</th>
                  <th className="py-2.5 pr-4 font-medium">Lokasi</th>
                  <th className="py-2.5 pr-4 font-medium">Kemampuan</th>
                  {isAdmin && (
                    <>
                      <th className="py-2.5 pr-4 font-medium">Bulan Ini</th>
                      <th className="py-2.5 pr-4 font-medium">Tahun {year}</th>
                      <th className="py-2.5 font-medium">Kelompok</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {paginatedMembers.map((member) => {
                  const monthCount = member.monthCount ?? 0;
                  const monthBar = Math.round((monthCount / maxMonthCount) * 100);
                  const yearBar = Math.round((member.yearCount / maxYearCount) * 100);
                  const capabilities = [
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
                          {capabilities.length > 0 ? (
                            capabilities.map((cap) => (
                              <span
                                key={cap}
                                className={`rounded border px-2 py-0.5 text-xs ${
                                  CAPABILITY_BADGE_CLASSES[cap ?? ""] ??
                                  "border-neutral-300 bg-neutral-100 text-black"
                                }`}
                              >
                                {cap}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-muted">-</span>
                          )}
                        </div>
                      </td>
                      {isAdmin && (
                        <>
                          <td className="py-3 pr-4">
                            <div className="flex items-center gap-2">
                              <span className="w-6 font-medium tabular-nums text-black">
                                {monthCount}
                              </span>
                              <div className="h-2.5 w-24 overflow-hidden rounded-full bg-neutral-200">
                                <div
                                  className="h-full rounded-full bg-black"
                                  style={{ width: `${monthBar}%` }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="py-3 pr-4">
                            <div className="flex items-center gap-2">
                              <span className="w-6 font-medium tabular-nums text-black">
                                {member.yearCount}
                              </span>
                              <div className="h-2.5 w-24 overflow-hidden rounded-full bg-neutral-200">
                                <div
                                  className="h-full rounded-full bg-neutral-600"
                                  style={{ width: `${yearBar}%` }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="py-3">
                            <span
                              className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${groupBadgeClass(
                                member.yearCount,
                              )}`}
                            >
                              {yearGroup(member.yearCount)}
                            </span>
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {totalPages > 1 && (
              <Pagination className="mt-5 pt-2">
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      disabled={safePage <= 1}
                      onClick={() => setPage(Math.max(1, safePage - 1))}
                    />
                  </PaginationItem>
                  {pageItems.map((item, idx) =>
                    item === "ellipsis" ? (
                      <PaginationItem key={`ellipsis-${idx}`}>
                        <PaginationEllipsis />
                      </PaginationItem>
                    ) : (
                      <PaginationItem key={item}>
                        <PaginationLink
                          isActive={item === safePage}
                          onClick={() => setPage(item)}
                        >
                          {item}
                        </PaginationLink>
                      </PaginationItem>
                    ),
                  )}
                  <PaginationItem>
                    <PaginationNext
                      disabled={safePage >= totalPages}
                      onClick={() =>
                        setPage(Math.min(totalPages, safePage + 1))
                      }
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            )}
          </div>
        )}
      </section>
      )}

      <AlertDialog
        open={isFullAdmin && !isPic && confirmSyncOpen}
        onOpenChange={(open) => {
          if (!syncing) setConfirmSyncOpen(open);
        }}
      >
        <AlertDialogContent className="gap-0 overflow-hidden p-0 sm:max-w-[440px]">
          <AlertDialogHeader className="p-6">
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              Tindakan ini akan menyinkronkan data anggota dan jadwal dari
              spreadsheet ke sistem. Pastikan data di spreadsheet sudah benar
              sebelum melanjutkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="border-t border-neutral-200 bg-neutral-50 px-6 py-3.5">
            <AlertDialogCancel
              disabled={syncing}
              onClick={() => setConfirmSyncOpen(false)}
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              variant="default"
              disabled={syncing}
              onClick={() => {
                setConfirmSyncOpen(false);
                void handleSynchronize();
              }}
            >
              Continue
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
