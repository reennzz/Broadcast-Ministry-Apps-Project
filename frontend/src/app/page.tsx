"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { errorMessage, useAuth, useGuard } from "@/components/auth-provider";
import { Button, MonthField, Notice } from "@/components/ui";
import { api } from "@/lib/api";
import {
  DashboardData,
  LOCATION_LABELS,
  Location,
  Member,
  SyncSpreadsheetResult,
  allowedLocationsForRole,
  yearGroup,
} from "@/lib/labels";
import { downloadDashboardSummary } from "@/lib/dashboard-summary";

const USER_PAGE_SIZE = 10;

type LocationFilter = "ALL" | Location;
type GroupFilter = "ALL" | "ZERO" | "UP_TO_FIVE" | "MORE_THAN_FIVE";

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
  const isFullAdmin = isAdmin && auth.role === "ADMIN";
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

  const totalPages = Math.max(
    1,
    Math.ceil(filteredMembers.length / USER_PAGE_SIZE),
  );
  const currentPage = Math.min(page, totalPages);
  const visibleMembers = useMemo(
    () =>
      isAdmin
        ? filteredMembers
        : filteredMembers.slice(
            (currentPage - 1) * USER_PAGE_SIZE,
            currentPage * USER_PAGE_SIZE,
          ),
    [filteredMembers, isAdmin, currentPage],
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
        `Sinkronisasi Google Spreadsheet berhasil: ${memberChanges}, ${stats.scheduleDatesSynced} tanggal jadwal (${stats.slotsSynced} slot), ${stats.historicalDutiesSynced} catatan tugas.`,
      );
    } catch (err: unknown) {
      if (guard(err)) return;
      setDlError(errorMessage(err));
    } finally {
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
        <div className="flex flex-wrap items-center gap-3">
          <MonthField
            year={year}
            month={month}
            onChange={(nextYear, nextMonth) => {
              setYear(nextYear);
              setMonth(nextMonth);
            }}
          />
          {isFullAdmin && (
            <Button
              type="button"
              variant="ghost"
              disabled={syncing || downloading || loading}
              onClick={() => void handleSynchronize()}
            >
              {syncing ? "Synchronizing..." : "Synchronize"}
            </Button>
          )}
          {isAdmin && (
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
          <Link
            href="/jadwal"
            className="rounded-lg border border-line bg-white px-3 py-2 text-sm font-medium text-black hover:bg-neutral-100"
          >
            Buka Jadwal
          </Link>
        </div>
      </div>

      {error && <Notice>{error}</Notice>}
      {dlError && <Notice>{dlError}</Notice>}
      {dlSuccess && (
        <p className="rounded-lg border border-black bg-neutral-100 px-3 py-2 text-sm text-black">
          {dlSuccess}
        </p>
      )}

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

      <section className="rounded-2xl border border-line bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <div className="flex flex-wrap items-center gap-2">
            {locationOptions.map((loc) => {
              const active = activeLocationFilter === loc;
              return (
                <button
                  key={loc}
                  type="button"
                  onClick={() => {
                    setLocationFilter(loc);
                    setPage(1);
                  }}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? "bg-black text-white"
                      : "border border-line bg-white text-muted hover:text-black"
                  }`}
                >
                  {loc === "ALL" ? "Semua Lokasi" : LOCATION_LABELS[loc]}
                </button>
              );
            })}
          </div>

          {isAdmin && (
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { key: "ALL", label: "Semua Kelompok" },
                  { key: "ZERO", label: "Belum pernah" },
                  { key: "UP_TO_FIVE", label: "Sampai 5 kali" },
                  { key: "MORE_THAN_FIVE", label: "Lebih dari 5" },
                ] as const
              ).map((item) => {
                const active = groupFilter === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setGroupFilter(item.key)}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? "bg-black text-white"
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
            placeholder="Cari nama anggota..."
            className="w-full rounded-lg border border-line bg-white px-3 py-1.5 text-sm text-foreground outline-none focus:border-black sm:w-56"
          />
        </div>

        {loading && !data ? (
          <p className="py-10 text-center text-sm text-muted">
            Memuat data pelayanan...
          </p>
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
                {visibleMembers.map((member) => {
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
                      {isAdmin && (
                        <>
                          <td className="py-3 pr-4">
                            <div className="flex items-center gap-2">
                              <span className="w-6 font-medium text-black">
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
                              <span className="w-6 font-medium text-black">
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

            {!isAdmin && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-xs text-muted">
                <span>
                  Menampilkan {(currentPage - 1) * USER_PAGE_SIZE + 1}–
                  {Math.min(
                    currentPage * USER_PAGE_SIZE,
                    filteredMembers.length,
                  )}{" "}
                  dari {filteredMembers.length} anggota
                </span>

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
                  {Array.from(
                    { length: totalPages },
                    (_, index) => index + 1,
                  ).map((pageNum) => (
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
                  ))}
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
