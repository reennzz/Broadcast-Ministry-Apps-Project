"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { errorMessage, useAuth, useGuard } from "@/components/auth-provider";
import {
  Button,
  MonthField,
  Notice,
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
import { DatePicker } from "@/components/ui/date-picker";
import { Spinner } from "@/components/ui/spinner";
import { api } from "@/lib/api";
import {
  Assignee,
  canManageSite,
  formatLongDate,
  Member,
  monthBounds,
  normalizeSlotAssignees,
  ROLE_LABELS,
  Role,
  ROLES_BY_SITE,
  ServiceDay,
  Site,
  SITE_LABELS,
} from "@/lib/labels";
import { downloadScheduleImage } from "@/lib/schedule-image";

type SyncCalendarResult = {
  from: string;
  to: string;
  added: string[];
  removed: string[];
  total: number;
  days: ServiceDay[];
};

const SITE_BOX_THEME: Record<
  Site,
  {
    box: string;
    heading: string;
    roleLabel: string;
    userSlot: string;
    adminSelect: string;
  }
> = {
  BARAT: {
    box: "border-green-300 bg-green-100",
    heading: "text-green-900",
    roleLabel: "text-green-950/80",
    userSlot: "border-green-300",
    adminSelect:
      "border-green-300 ring-green-700/15 focus:border-green-700",
  },
  UTARA: {
    box: "border-orange-300 bg-orange-100",
    heading: "text-orange-900",
    roleLabel: "text-orange-950/80",
    userSlot: "border-orange-300",
    adminSelect:
      "border-orange-300 ring-orange-700/15 focus:border-orange-700",
  },
};

function membersForRole(role: Role, list: Member[]) {
  if (role === "PIC") return list.filter((member) => member.isPic);
  if (role === "SWITCHER") return list.filter((member) => member.canSwitcher);
  return list;
}

export default function JadwalPage() {
  const auth = useAuth();
  const guard = useGuard();
  const isAdmin = auth.ready && Boolean(auth.username);
  const isFullAdmin = auth.ready && auth.role === "ADMIN";
  const now = useMemo(() => new Date(), []);

  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  const [days, setDays] = useState<ServiceDay[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [newDate, setNewDate] = useState("");

  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [confirmSyncOpen, setConfirmSyncOpen] = useState(false);
  const [confirmAddDateOpen, setConfirmAddDateOpen] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!auth.ready) return;
    setLoading(true);
    setError(null);
    try {
      const { start, end } = monthBounds(year, month);
      const schedulePath = `/schedule?from=${start}&to=${end}`;
      const [scheduleRows, memberRows] = await Promise.all([
        api<ServiceDay[]>(schedulePath),
        isAdmin ? api<Member[]>(`/members?year=${year}`) : Promise.resolve([]),
      ]);
      setDays(scheduleRows);
      setMembers(memberRows);
    } catch (err: unknown) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [auth.ready, isAdmin, year, month]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const sortedMembers = useMemo(
    () =>
      members
        .filter((member) => member.active)
        .sort((a, b) => a.nickname.localeCompare(b.nickname, "id-ID")),
    [members],
  );

  function replaceDay(updated: ServiceDay) {
    setDays((prev) =>
      prev
        .map((item) => (item.id === updated.id ? updated : item))
        .sort((a, b) => a.date.localeCompare(b.date)),
    );
  }

  async function handleSlotChange(
    date: string,
    site: Site,
    role: Role,
    position: 1 | 2,
    memberId: string,
    hasExisting: boolean,
  ) {
    const key = `slot:${date}:${site}:${role}:${position}`;
    setBusyKey(key);
    setError(null);
    setStatusMessage(null);
    const toastId = isFullAdmin
      ? toast.loading(hasExisting ? "Updating" : "Processing")
      : null;
    try {
      const updated = await api<ServiceDay>("/schedule/slots", {
        method: "PUT",
        body: JSON.stringify({
          date,
          site,
          role,
          position,
          memberId: memberId || null,
        }),
      });
      replaceDay(updated);
      setStatusMessage("Slot jadwal berhasil disimpan.");
    } catch (err: unknown) {
      if (guard(err)) return;
      setError(errorMessage(err));
    } finally {
      if (toastId !== null) toast.dismiss(toastId);
      setBusyKey(null);
    }
  }

  async function handleLitToggle(date: string, site: Site, enabled: boolean) {
    const key = `lit:${date}:${site}`;
    setBusyKey(key);
    setError(null);
    setStatusMessage(null);
    try {
      const updated = await api<ServiceDay>("/schedule/lit", {
        method: "PUT",
        body: JSON.stringify({ date, site, enabled }),
      });
      replaceDay(updated);
      setStatusMessage(
        enabled
          ? `Penanda LIT ${SITE_LABELS[site]} pada ${formatLongDate(date)} diaktifkan.`
          : `Penanda LIT ${SITE_LABELS[site]} pada ${formatLongDate(date)} dihapus.`,
      );
    } catch (err: unknown) {
      if (guard(err)) return;
      setError(errorMessage(err));
    } finally {
      setBusyKey(null);
    }
  }

  async function handleAddDate() {
    if (!newDate) return;
    setBusyKey("add-date");
    setError(null);
    setStatusMessage(null);
    try {
      const created = await api<ServiceDay>("/schedule/dates", {
        method: "POST",
        body: JSON.stringify({ date: newDate }),
      });
      setDays((prev) => {
        const without = prev.filter((item) => item.id !== created.id);
        return [...without, created].sort((a, b) =>
          a.date.localeCompare(b.date),
        );
      });
      setNewDate("");
      setStatusMessage(`Tanggal ${formatLongDate(created.date)} ditambahkan.`);
    } catch (err: unknown) {
      if (guard(err)) return;
      setError(errorMessage(err));
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDownloadImage() {
    setDownloading(true);
    setError(null);
    setStatusMessage(null);
    try {
      const monthSlug = `${year}-${String(month).padStart(2, "0")}`;
      const monthLabel = new Intl.DateTimeFormat("id-ID", {
        month: "long",
        year: "numeric",
      }).format(new Date(year, month - 1, 1));
      const filename = `serving-schedule-${monthSlug}.png`;
      await downloadScheduleImage(days, filename, monthLabel);
      setStatusMessage(
        `Gambar jadwal ${monthLabel} (${days.length} tanggal, Barat & Utara) berhasil diunduh.`,
      );
    } catch (err: unknown) {
      setError(errorMessage(err));
    } finally {
      setDownloading(false);
    }
  }

  async function handleSyncCalendar() {
    setSyncing(true);
    setError(null);
    setStatusMessage(null);
    const toastId = toast.loading("Syncing");
    try {
      const result = await api<SyncCalendarResult>("/schedule/sync-calendar", {
        method: "POST",
        body: JSON.stringify({ from: "2026-12-01", to: "2027-12-31" }),
      });
      await loadData();
      setStatusMessage(
        `Kalender disinkronkan (${result.total} tanggal Feast; +${result.added.length} ditambah, -${result.removed.length} dihapus).`,
      );
    } catch (err: unknown) {
      if (guard(err)) return;
      setError(errorMessage(err));
    } finally {
      toast.dismiss(toastId);
      setSyncing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted">
            Serving Schedule
          </p>
          <h1 className="font-display text-3xl font-bold text-black">
            Jadwal Barat &amp; Utara
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isFullAdmin && (
            <Button
              type="button"
              variant="ghost"
              disabled={syncing || loading}
              onClick={() => setConfirmSyncOpen(true)}
            >
              {syncing ? "Menyinkronkan..." : "Sinkronkan Kalender"}
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            disabled={downloading || loading || days.length === 0}
            onClick={() => void handleDownloadImage()}
          >
            {downloading ? "Menyiapkan Gambar..." : "Download Gambar Jadwal"}
          </Button>
          {isFullAdmin && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (!newDate || busyKey === "add-date") return;
                setConfirmAddDateOpen(true);
              }}
              className="flex flex-wrap items-center gap-2"
            >
              <DatePicker
                value={newDate}
                onChange={setNewDate}
                placeholder="Pilih tanggal"
                ariaLabel="Tanggal ibadah baru"
                disabled={busyKey === "add-date"}
              />
              <Button type="submit" disabled={busyKey === "add-date" || !newDate}>
                {busyKey === "add-date" ? "Menambah..." : "Tambah Tanggal"}
              </Button>
            </form>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted">Bulan:</span>
          <MonthField
            year={year}
            month={month}
            className="h-8 text-xs"
            onChange={(nextYear, nextMonth) => {
              setYear(nextYear);
              setMonth(nextMonth);
            }}
          />
        </div>

        <p className="text-xs text-muted">
          {isAdmin
            ? `Pilihan PIC dan Switcher disaring sesuai peran anggota (${sortedMembers.length} anggota aktif).`
            : "Menampilkan jadwal per bulan."}
        </p>
      </div>

      {error && <Notice>{error}</Notice>}
      {statusMessage && <Notice variant="success">{statusMessage}</Notice>}

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-line bg-white p-10 text-muted">
          <Spinner className="size-6" />
        </div>
      ) : days.length === 0 ? (
        <div className="rounded-2xl border border-line bg-white p-10 text-center text-sm text-muted">
          {isFullAdmin
            ? "Belum ada tanggal Feast di bulan ini. Tambahkan tanggal baru di atas."
            : "Belum ada jadwal Feast di bulan ini."}
        </div>
      ) : (
        <div className="space-y-5">
          {days.map((day) => {
            const hasLit = Boolean(day.lit?.BARAT || day.lit?.UTARA);
            return (
              <article
                key={day.id}
                className="rounded-2xl border border-line bg-white p-5"
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="font-display text-xl font-bold text-black">
                        {formatLongDate(day.date)}
                      </h2>
                      {hasLit && (
                        <span className="inline-flex items-center rounded-full border border-black bg-black px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-white">
                          LIT
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted">{day.date}</p>
                  </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                  {(["BARAT", "UTARA"] as const).map((site) => {
                    const theme = SITE_BOX_THEME[site];
                    const siteLit = Boolean(day.lit?.[site]);
                    const litBusy = busyKey === `lit:${day.date}:${site}`;
                    const canEditSite =
                      auth.ready && canManageSite(auth.role, site);
                    return (
                      <div
                        key={site}
                        className={`rounded-xl border p-4 ${theme.box}`}
                      >
                        <div className="mb-3 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <h3
                              className={`text-sm font-semibold uppercase tracking-wider ${theme.heading}`}
                            >
                              {SITE_LABELS[site]}
                            </h3>
                            {siteLit && (
                              <span className="inline-flex items-center rounded-full border border-black bg-black px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                                LIT
                              </span>
                            )}
                          </div>
                          {canEditSite && (
                            <button
                              type="button"
                              aria-pressed={siteLit}
                              disabled={litBusy}
                              onClick={() =>
                                void handleLitToggle(day.date, site, !siteLit)
                              }
                              className={`inline-flex h-6 cursor-pointer items-center justify-center whitespace-nowrap rounded-full border px-2.5 text-[11px] font-medium transition outline-none focus-visible:ring-2 focus-visible:ring-black/25 disabled:cursor-not-allowed disabled:opacity-50 ${
                                siteLit
                                  ? "border-black bg-white text-black hover:bg-neutral-100"
                                  : "border-black/20 bg-white/70 text-muted hover:border-black hover:text-black"
                              }`}
                            >
                              {siteLit ? "Hapus LIT" : "+ LIT"}
                            </button>
                          )}
                        </div>

                        <div className="space-y-2.5">
                          {ROLES_BY_SITE[site].map((role) => {
                            const pair = normalizeSlotAssignees(
                              day.slots[site][role],
                            );
                            const filled = pair.filter(
                              (item): item is NonNullable<Assignee> =>
                                item !== null,
                            );
                            const roleMembers = membersForRole(
                              role,
                              sortedMembers,
                            );

                            return (
                              <div
                                key={role}
                                className="grid grid-cols-[110px_1fr] items-center gap-2 text-sm"
                              >
                                <span
                                  className={`font-medium ${theme.roleLabel}`}
                                >
                                  {ROLE_LABELS[role]}
                                </span>
                                {canEditSite ? (
                                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                    {([0, 1] as const).map((idx) => {
                                      const position = (idx + 1) as 1 | 2;
                                      const current = pair[idx];
                                      const other = pair[idx === 0 ? 1 : 0];
                                      const filteredForSlot = other
                                        ? roleMembers.filter(
                                            (member) => member.id !== other.id,
                                          )
                                        : roleMembers;
                                      const options =
                                        current &&
                                        !filteredForSlot.some(
                                          (member) => member.id === current.id,
                                        )
                                          ? [
                                              {
                                                id: current.id,
                                                nickname: current.nickname,
                                                fullName: current.fullName,
                                              },
                                              ...filteredForSlot,
                                            ]
                                          : filteredForSlot;
                                      const slotBusy =
                                        busyKey ===
                                        `slot:${day.date}:${site}:${role}:${position}`;

                                      return (
                                        <select
                                          key={position}
                                          aria-label={`${SITE_LABELS[site]} ${ROLE_LABELS[role]} Nama ${position}`}
                                          value={current?.id ?? ""}
                                          disabled={slotBusy}
                                          onChange={(event) =>
                                            void handleSlotChange(
                                              day.date,
                                              site,
                                              role,
                                              position,
                                              event.target.value,
                                              Boolean(current?.id),
                                            )
                                          }
                                          className={`min-w-0 w-full rounded-lg border bg-white px-2.5 py-2 text-sm text-foreground outline-none focus:ring-2 disabled:bg-neutral-100 ${theme.adminSelect}`}
                                        >
                                          <option value="">{`-- Nama ${position} --`}</option>
                                          {options.map((member) => (
                                            <option
                                              key={member.id}
                                              value={member.id}
                                            >
                                              {member.nickname}
                                            </option>
                                          ))}
                                        </select>
                                      );
                                    })}
                                  </div>
                                ) : (
                                  <span
                                    className={`rounded-lg border bg-white px-3 py-2 text-sm text-foreground ${theme.userSlot}`}
                                  >
                                    {filled.length > 0
                                      ? filled
                                          .map((member) => member.nickname)
                                          .join(", ")
                                      : "—"}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <AlertDialog
        open={isFullAdmin && confirmSyncOpen}
        onOpenChange={(open) => {
          if (!syncing) setConfirmSyncOpen(open);
        }}
      >
        <AlertDialogContent className="gap-0 overflow-hidden p-0 sm:max-w-[440px]">
          <AlertDialogHeader className="p-6">
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              Tindakan ini akan menyinkronkan kalender jadwal Feast (2026-12-01
              hingga 2027-12-31). Tanggal yang tidak sesuai dapat ditambahkan
              atau dihapus.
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
                void handleSyncCalendar();
              }}
            >
              Continue
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={isFullAdmin && confirmAddDateOpen}
        onOpenChange={(open) => {
          if (busyKey !== "add-date") setConfirmAddDateOpen(open);
        }}
      >
        <AlertDialogContent className="gap-0 overflow-hidden p-0 sm:max-w-[440px]">
          <AlertDialogHeader className="p-6">
            <AlertDialogTitle>Konfirmasi tambah tanggal</AlertDialogTitle>
            <AlertDialogDescription>
              Apakah Anda yakin ingin menambahkan tanggal jadwal{" "}
              <span className="font-medium text-neutral-900">
                {newDate ? formatLongDate(newDate) : ""}
              </span>
              {newDate ? ` (${newDate})` : ""}?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="border-t border-neutral-200 bg-neutral-50 px-6 py-3.5">
            <AlertDialogCancel
              disabled={busyKey === "add-date"}
              onClick={() => setConfirmAddDateOpen(false)}
            >
              Batal
            </AlertDialogCancel>
            <AlertDialogAction
              variant="default"
              disabled={busyKey === "add-date" || !newDate}
              onClick={() => {
                setConfirmAddDateOpen(false);
                void handleAddDate();
              }}
            >
              Tambah Tanggal
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
