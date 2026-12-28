"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { errorMessage, useAuth } from "@/components/auth-provider";
import {
  Button,
  Field,
  FilterPill,
  Notice,
  SearchField,
  buttonStyles,
  inputClass,
} from "@/components/ui";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { api } from "@/lib/api";
import {
  SITE_LABELS,
  Site,
  TICKET_STATUS_LABELS,
  TicketAssignee,
  TicketComment,
  TicketItem,
  TicketStatus,
  allowedTicketSiteForRole,
  canAccessTickets,
} from "@/lib/labels";

type ViewMode = "board" | "list";
type StatusFilter = "ALL" | TicketStatus;
type SiteFilter = "ALL" | Site;

type TicketFormState = {
  title: string;
  description: string;
  site: Site;
  status: TicketStatus;
  assigneeId: string;
};

function defaultSiteForRole(role: string | null): Site {
  return role === "PIC Utara" ? "UTARA" : "BARAT";
}

function statusBadgeClass(status: TicketStatus) {
  return status === "SOLVED"
    ? "border-emerald-300 bg-emerald-50 text-emerald-800"
    : "border-amber-300 bg-amber-50 text-amber-800";
}

function siteBadgeClass(site: Site) {
  return site === "BARAT"
    ? "border-sky-300 bg-sky-50 text-sky-800"
    : "border-violet-300 bg-violet-50 text-violet-800";
}

function formatShortDate(iso: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function initials(name: string) {
  return name.trim().slice(0, 2).toUpperCase();
}

export default function TicketPage() {
  const auth = useAuth();
  const hasAccess = auth.ready && canAccessTickets(auth.role);
  const isFullAdmin = auth.ready && auth.role === "ADMIN";
  const lockedSite = useMemo(
    () => allowedTicketSiteForRole(auth.role),
    [auth.role],
  );

  const [tickets, setTickets] = useState<TicketItem[]>([]);
  const [assignees, setAssignees] = useState<TicketAssignee[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [updatingAssigneeId, setUpdatingAssigneeId] = useState<string | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>("board");
  const [search, setSearch] = useState("");
  const [siteFilter, setSiteFilter] = useState<SiteFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("ALL");

  const effectiveSiteFilter: SiteFilter = lockedSite ?? siteFilter;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TicketItem | null>(null);
  const [form, setForm] = useState<TicketFormState>({
    title: "",
    description: "",
    site: "BARAT",
    status: "UNSOLVED",
    assigneeId: "",
  });

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TicketStatus | null>(
    null,
  );

  const [detailTicket, setDetailTicket] = useState<TicketItem | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [commentBody, setCommentBody] = useState("");
  const [commentBusy, setCommentBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TicketItem | null>(null);

  const loadData = useCallback(async () => {
    if (!hasAccess) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [ticketRows, adminUsers] = await Promise.all([
        api<TicketItem[]>("/tickets"),
        api<TicketAssignee[]>("/tickets/assignees"),
      ]);
      setTickets(ticketRows);
      setAssignees(adminUsers);
    } catch (err: unknown) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [hasAccess]);

  useEffect(() => {
    if (!auth.ready) return;
    void loadData();
  }, [auth.ready, loadData]);

  useEffect(() => {
    if (!deleteTarget) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && busyId !== deleteTarget?.id) {
        setDeleteTarget(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deleteTarget, busyId]);

  const filteredTickets = useMemo(() => {
    const term = search.trim().toLowerCase();
    return tickets.filter((ticket) => {
      if (effectiveSiteFilter !== "ALL" && ticket.site !== effectiveSiteFilter)
        return false;
      if (statusFilter !== "ALL" && ticket.status !== statusFilter) return false;
      if (assigneeFilter === "UNASSIGNED" && ticket.assigneeId !== null) {
        return false;
      }
      if (
        assigneeFilter !== "ALL" &&
        assigneeFilter !== "UNASSIGNED" &&
        ticket.assigneeId !== assigneeFilter
      ) {
        return false;
      }
      if (!term) return true;
      return (
        ticket.code.toLowerCase().includes(term) ||
        ticket.title.toLowerCase().includes(term) ||
        ticket.description.toLowerCase().includes(term) ||
        ticket.createdBy.toLowerCase().includes(term) ||
        (ticket.assignee?.username.toLowerCase().includes(term) ?? false)
      );
    });
  }, [tickets, search, effectiveSiteFilter, statusFilter, assigneeFilter]);

  const unsolvedTickets = useMemo(
    () => filteredTickets.filter((t) => t.status === "UNSOLVED"),
    [filteredTickets],
  );

  const solvedTickets = useMemo(
    () => filteredTickets.filter((t) => t.status === "SOLVED"),
    [filteredTickets],
  );

  const counts = useMemo(() => {
    let unsolved = 0;
    let solved = 0;
    for (const ticket of tickets) {
      if (ticket.status === "SOLVED") solved += 1;
      else unsolved += 1;
    }
    return { total: tickets.length, unsolved, solved };
  }, [tickets]);

  function openCreateModal(initialStatus: TicketStatus = "UNSOLVED") {
    setEditing(null);
    setForm({
      title: "",
      description: "",
      site: defaultSiteForRole(auth.role),
      status: initialStatus,
      assigneeId: "",
    });
    setError(null);
    setModalOpen(true);
  }

  function openEditModal(ticket: TicketItem) {
    setEditing(ticket);
    setForm({
      title: ticket.title,
      description: ticket.description,
      site: ticket.site,
      status: ticket.status,
      assigneeId: ticket.assigneeId ?? "",
    });
    setError(null);
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;
    setModalOpen(false);
    setEditing(null);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!form.title.trim()) {
      setError("Judul ticket wajib diisi");
      return;
    }
    setSaving(true);
    setError(null);
    setStatusMessage(null);

    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        site: form.site,
        status: form.status,
        assigneeId: form.assigneeId || null,
      };

      if (editing) {
        const updated = await api<TicketItem>(`/tickets/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        setTickets((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item)),
        );
        setDetailTicket((prev) =>
          prev && prev.id === updated.id
            ? { ...updated, comments: prev.comments }
            : prev,
        );
        setStatusMessage(`Ticket ${updated.code} diperbarui`);
      } else {
        const created = await api<TicketItem>("/tickets", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setTickets((prev) => [created, ...prev]);
        setStatusMessage(`Ticket ${created.code} berhasil dibuat`);
      }
      setModalOpen(false);
      setEditing(null);
    } catch (err: unknown) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(ticket: TicketItem, nextStatus: TicketStatus) {
    if (ticket.status === nextStatus) return;
    setBusyId(ticket.id);
    setError(null);
    try {
      const updated = await api<TicketItem>(`/tickets/${ticket.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setTickets((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setDetailTicket((prev) =>
        prev && prev.id === updated.id
          ? { ...updated, comments: prev.comments }
          : prev,
      );
      setStatusMessage(
        `${updated.code} dipindahkan ke ${TICKET_STATUS_LABELS[nextStatus]}`,
      );
    } catch (err: unknown) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  function handleDelete(ticket: TicketItem) {
    setDeleteTarget(ticket);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const ticket = deleteTarget;

    setBusyId(ticket.id);
    setError(null);
    try {
      await api(`/tickets/${ticket.id}`, { method: "DELETE" });
      setTickets((prev) => prev.filter((item) => item.id !== ticket.id));
      setDetailTicket((prev) => (prev && prev.id === ticket.id ? null : prev));
      setDeleteTarget(null);
      setStatusMessage(`Ticket ${ticket.code} dihapus`);
    } catch (err: unknown) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  function handleDrop(targetStatus: TicketStatus) {
    setDragOverColumn(null);
    if (!draggedId) return;
    const ticket = tickets.find((t) => t.id === draggedId);
    setDraggedId(null);
    if (ticket && ticket.status !== targetStatus) {
      void handleStatusChange(ticket, targetStatus);
    }
  }

  async function openDetailModal(ticket: TicketItem) {
    setDetailTicket(ticket);
    setDetailLoading(true);
    setCommentBody("");
    setError(null);
    try {
      const full = await api<TicketItem>(`/tickets/${ticket.id}`);
      setDetailTicket(full);
    } catch (err: unknown) {
      setError(errorMessage(err));
    } finally {
      setDetailLoading(false);
    }
  }

  function closeDetailModal() {
    if (commentBusy) return;
    setDetailTicket(null);
    setCommentBody("");
  }

  async function handleDetailPatch(
    ticketId: string,
    patch: Partial<{
      status: TicketStatus;
      site: Site;
      assigneeId: string | null;
    }>,
  ) {
    setBusyId(ticketId);
    if ("assigneeId" in patch) {
      setUpdatingAssigneeId(ticketId);
    }
    setError(null);
    try {
      const updated = await api<TicketItem>(`/tickets/${ticketId}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      setTickets((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setDetailTicket((prev) =>
        prev && prev.id === updated.id
          ? { ...updated, comments: prev.comments }
          : prev,
      );
      setStatusMessage(`Ticket ${updated.code} diperbarui`);
    } catch (err: unknown) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
      if ("assigneeId" in patch) {
        setUpdatingAssigneeId(null);
      }
    }
  }

  async function handleAddComment(event: React.FormEvent) {
    event.preventDefault();
    if (!detailTicket) return;
    const trimmed = commentBody.trim();
    if (!trimmed) return;

    setCommentBusy(true);
    setError(null);
    try {
      const created = await api<TicketComment>(
        `/tickets/${detailTicket.id}/comments`,
        {
          method: "POST",
          body: JSON.stringify({ body: trimmed }),
        },
      );
      setDetailTicket((prev) =>
        prev
          ? {
              ...prev,
              commentCount: (prev.commentCount ?? 0) + 1,
              comments: [...(prev.comments ?? []), created],
            }
          : prev,
      );
      setTickets((prev) =>
        prev.map((item) =>
          item.id === detailTicket.id
            ? { ...item, commentCount: (item.commentCount ?? 0) + 1 }
            : item,
        ),
      );
      setCommentBody("");
    } catch (err: unknown) {
      setError(errorMessage(err));
    } finally {
      setCommentBusy(false);
    }
  }

  async function handleDeleteComment(commentId: string) {
    if (!detailTicket) return;
    setCommentBusy(true);
    setError(null);
    try {
      await api(`/tickets/${detailTicket.id}/comments/${commentId}`, {
        method: "DELETE",
      });
      setDetailTicket((prev) =>
        prev
          ? {
              ...prev,
              commentCount: Math.max(0, (prev.commentCount ?? 1) - 1),
              comments: (prev.comments ?? []).filter((c) => c.id !== commentId),
            }
          : prev,
      );
      setTickets((prev) =>
        prev.map((item) =>
          item.id === detailTicket.id
            ? { ...item, commentCount: Math.max(0, (item.commentCount ?? 1) - 1) }
            : item,
        ),
      );
    } catch (err: unknown) {
      setError(errorMessage(err));
    } finally {
      setCommentBusy(false);
    }
  }

  if (!auth.ready) {
    return (
      <div className="rounded-xl border border-line bg-white p-8 text-center text-sm text-muted">
        Memeriksa sesi login...
      </div>
    );
  }

  if (!hasAccess) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-line bg-white p-6 text-center">
        <h1 className="font-display text-2xl font-bold tracking-tight">
          Ticket
        </h1>
        <p className="mt-2 text-sm text-muted">
          Menu Ticket hanya dapat diakses oleh role Admin dan PIC. Silakan masuk
          terlebih dahulu.
        </p>
        <div className="mt-5">
          <Link href="/login" className={buttonStyles({ variant: "primary" })}>
            Login Admin &amp; PIC
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && <Notice onClose={() => setError(null)}>{error}</Notice>}
      {statusMessage && (
        <Notice variant="success" onClose={() => setStatusMessage(null)}>
          {statusMessage}
        </Notice>
      )}

      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
            Issue Tracking • Feast Jakarta
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold tracking-tight">
            Ticket
          </h1>
          <p className="mt-1 text-sm text-muted">
            {lockedSite
              ? `Pantau kendala teknis dan tindak lanjut tim untuk Feast ${SITE_LABELS[lockedSite]}.`
              : "Pantau kendala teknis dan tindak lanjut tim untuk Feast Barat & Utara."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Mode tampilan ticket"
            className="inline-flex rounded-lg border border-line bg-white p-0.5"
          >
            <button
              type="button"
              onClick={() => setViewMode("board")}
              aria-pressed={viewMode === "board"}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-3 text-xs font-medium transition ${
                viewMode === "board"
                  ? "bg-black text-white"
                  : "text-muted hover:text-black"
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="h-3.5 w-3.5"
                aria-hidden="true"
              >
                <rect x="3" y="4" width="7" height="16" rx="1.5" />
                <rect x="14" y="4" width="7" height="11" rx="1.5" />
              </svg>
              Kanban Board
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-pressed={viewMode === "list"}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-3 text-xs font-medium transition ${
                viewMode === "list"
                  ? "bg-black text-white"
                  : "text-muted hover:text-black"
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="h-3.5 w-3.5"
                aria-hidden="true"
              >
                <line x1="8" y1="6" x2="21" y2="6" />
                <line x1="8" y1="12" x2="21" y2="12" />
                <line x1="8" y1="18" x2="21" y2="18" />
                <circle cx="4" cy="6" r="1" />
                <circle cx="4" cy="12" r="1" />
                <circle cx="4" cy="18" r="1" />
              </svg>
              List
            </button>
          </div>

          <Button onClick={() => openCreateModal("UNSOLVED")}>
            + Buat Ticket
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-line bg-white px-4 py-3">
          <p className="text-xs text-muted">Total Ticket</p>
          <p className="font-display mt-1 text-2xl font-bold">{counts.total}</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 px-4 py-3">
          <p className="text-xs font-medium text-amber-800">Unsolved</p>
          <p className="font-display mt-1 text-2xl font-bold text-amber-900">
            {counts.unsolved}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 px-4 py-3">
          <p className="text-xs font-medium text-emerald-800">Solved</p>
          <p className="font-display mt-1 text-2xl font-bold text-emerald-900">
            {counts.solved}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-line bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <SearchField
            value={search}
            onChange={setSearch}
            placeholder="Cari kode, judul, atau pelapor..."
          />

          <select
            aria-label="Filter assignee"
            value={assigneeFilter}
            onChange={(event) => setAssigneeFilter(event.target.value)}
            className={`${inputClass} w-auto min-w-44`}
          >
            <option value="ALL">Semua Assignee</option>
            <option value="UNASSIGNED">Belum Ditugaskan</option>
            {assignees.map((admin) => (
              <option key={admin.id} value={admin.id}>
                {admin.username} (Admin)
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted">Lokasi:</span>
          {lockedSite ? (
            <FilterPill active onClick={() => setSiteFilter(lockedSite)}>
              Feast {SITE_LABELS[lockedSite]}
            </FilterPill>
          ) : (
            (["ALL", "BARAT", "UTARA"] as const).map((site) => (
              <FilterPill
                key={site}
                active={effectiveSiteFilter === site}
                onClick={() => setSiteFilter(site)}
              >
                {site === "ALL" ? "Semua" : `Feast ${SITE_LABELS[site]}`}
              </FilterPill>
            ))
          )}

          {viewMode === "list" && (
            <>
              <span className="ml-1 text-xs font-medium text-muted">
                Status:
              </span>
              {(["ALL", "UNSOLVED", "SOLVED"] as const).map((status) => (
                <FilterPill
                  key={status}
                  active={statusFilter === status}
                  onClick={() => setStatusFilter(status)}
                >
                  {status === "ALL" ? "Semua" : TICKET_STATUS_LABELS[status]}
                </FilterPill>
              ))}
            </>
          )}
        </div>
      </div>

      {/* Main Content */}
      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-line bg-white p-10 text-muted">
          <Spinner className="size-6" />
        </div>
      ) : viewMode === "board" ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {(
            [
              {
                status: "UNSOLVED" as const,
                title: "Unsolved",
                items: unsolvedTickets,
                dotClass: "bg-amber-500",
                columnBg: "bg-neutral-50/70",
              },
              {
                status: "SOLVED" as const,
                title: "Solved",
                items: solvedTickets,
                dotClass: "bg-emerald-500",
                columnBg: "bg-neutral-50/70",
              },
            ] as const
          ).map((column) => {
            const isDropTarget = dragOverColumn === column.status;
            return (
              <section
                key={column.status}
                onDragOver={(event) => {
                  event.preventDefault();
                  if (dragOverColumn !== column.status) {
                    setDragOverColumn(column.status);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverColumn === column.status) {
                    setDragOverColumn(null);
                  }
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  handleDrop(column.status);
                }}
                className={`flex min-h-[420px] flex-col rounded-xl border p-3.5 transition ${
                  isDropTarget
                    ? "border-black bg-neutral-100 ring-2 ring-black/15"
                    : `border-line ${column.columnBg}`
                }`}
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${column.dotClass}`}
                    />
                    <h2 className="font-display text-sm font-bold uppercase tracking-wider">
                      {column.title}
                    </h2>
                    <span className="rounded-full border border-line bg-white px-2 py-0.5 text-xs font-semibold text-ink">
                      {column.items.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openCreateModal(column.status)}
                    className="cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-muted transition hover:bg-white hover:text-black"
                  >
                    + Tambah
                  </button>
                </div>

                <div className="flex flex-1 flex-col gap-2.5">
                  {column.items.length === 0 ? (
                    <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-neutral-300 bg-white/60 p-6 text-center text-xs text-muted">
                      Tidak ada ticket {column.title.toLowerCase()}
                    </div>
                  ) : (
                    column.items.map((ticket) => {
                      const nextStatus: TicketStatus =
                        ticket.status === "UNSOLVED" ? "SOLVED" : "UNSOLVED";
                      const isBusy = busyId === ticket.id;

                      return (
                        <article
                          key={ticket.id}
                          draggable={!isBusy}
                          onClick={() => void openDetailModal(ticket)}
                          onDragStart={() => setDraggedId(ticket.id)}
                          onDragEnd={() => {
                            setDraggedId(null);
                            setDragOverColumn(null);
                          }}
                          className={`group cursor-pointer rounded-xl border border-line bg-white p-3.5 shadow-2xs transition hover:border-neutral-400 ${
                            draggedId === ticket.id ? "opacity-50" : ""
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <span className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-neutral-700">
                                {ticket.code}
                              </span>
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${siteBadgeClass(
                                  ticket.site,
                                )}`}
                              >
                                Feast {SITE_LABELS[ticket.site]}
                              </span>
                            </div>

                            <span
                              className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusBadgeClass(
                                ticket.status,
                              )}`}
                            >
                              {TICKET_STATUS_LABELS[ticket.status]}
                            </span>
                          </div>

                          <h3 className="mt-2.5 text-sm font-semibold leading-snug text-ink">
                            {ticket.title}
                          </h3>

                          {ticket.description && (
                            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">
                              {ticket.description}
                            </p>
                          )}

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 pt-2.5">
                            <div className="flex items-center gap-2 text-xs text-muted">
                              {ticket.assignee ? (
                                <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-black text-[10px] font-bold text-white">
                                    {initials(ticket.assignee.username)}
                                  </span>
                                  {ticket.assignee.username}
                                </span>
                              ) : (
                                <span className="italic text-neutral-400">
                                  Belum ditugaskan
                                </span>
                              )}
                              <span>•</span>
                              <span>{formatShortDate(ticket.createdAt)}</span>
                              {(ticket.commentCount ?? 0) > 0 && (
                                <>
                                  <span>•</span>
                                  <span className="inline-flex items-center gap-1 font-medium text-ink">
                                    💬 {ticket.commentCount}
                                  </span>
                                </>
                              )}
                            </div>

                            <div
                              className="flex items-center gap-1"
                              onClick={(event) => event.stopPropagation()}
                            >
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleStatusChange(ticket, nextStatus)
                                }
                              >
                                {ticket.status === "UNSOLVED"
                                  ? "Tandai Solved"
                                  : "Buka Lagi"}
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={isBusy}
                                onClick={() => openEditModal(ticket)}
                              >
                                Edit
                              </Button>
                              <Button
                                size="sm"
                                variant="danger"
                                disabled={isBusy}
                                onClick={() => void handleDelete(ticket)}
                              >
                                Hapus
                              </Button>
                            </div>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        /* List View */
        <div className="overflow-hidden rounded-xl border border-line bg-white">
          {filteredTickets.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted">
              Tidak ada ticket yang sesuai dengan filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-neutral-50 text-xs font-semibold uppercase tracking-wider text-muted">
                    <th className="px-4 py-3">Kode</th>
                    <th className="px-4 py-3">Ticket</th>
                    <th className="px-4 py-3">Lokasi Feast</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Assignee (Admin)</th>
                    <th className="px-4 py-3">Pelapor</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {filteredTickets.map((ticket) => {
                    const nextStatus: TicketStatus =
                      ticket.status === "UNSOLVED" ? "SOLVED" : "UNSOLVED";
                    const isBusy = busyId === ticket.id;

                    return (
                      <tr
                        key={ticket.id}
                        onClick={() => void openDetailModal(ticket)}
                        className="cursor-pointer transition hover:bg-neutral-50/80"
                      >
                        <td className="px-4 py-3 align-top">
                          <span className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-neutral-700">
                            {ticket.code}
                          </span>
                        </td>
                        <td className="max-w-md px-4 py-3 align-top">
                          <p className="font-semibold text-ink">
                            {ticket.title}
                          </p>
                          {ticket.description && (
                            <p className="mt-0.5 line-clamp-2 text-xs text-muted">
                              {ticket.description}
                            </p>
                          )}
                          <p className="mt-1 flex items-center gap-2 text-[11px] text-neutral-400">
                            <span>Dibuat {formatShortDate(ticket.createdAt)}</span>
                            {(ticket.commentCount ?? 0) > 0 && (
                              <span className="font-medium text-neutral-600">
                                • 💬 {ticket.commentCount} komentar
                              </span>
                            )}
                          </p>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <span
                            className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${siteBadgeClass(
                              ticket.site,
                            )}`}
                          >
                            {SITE_LABELS[ticket.site]}
                          </span>
                        </td>
                        <td
                          className="px-4 py-3 align-top"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleStatusChange(ticket, nextStatus)
                            }
                            title="Klik untuk ubah status"
                            className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50 ${statusBadgeClass(
                              ticket.status,
                            )}`}
                          >
                            {TICKET_STATUS_LABELS[ticket.status]}
                          </button>
                        </td>
                        <td className="px-4 py-3 align-top">
                          {ticket.assignee ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink">
                              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-black text-[10px] font-bold text-white">
                                {initials(ticket.assignee.username)}
                              </span>
                              {ticket.assignee.username}
                            </span>
                          ) : (
                            <span className="text-xs italic text-neutral-400">
                              Belum ditugaskan
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 align-top text-xs text-muted">
                          {ticket.createdBy}
                        </td>
                        <td
                          className="px-4 py-3 align-top text-right"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={isBusy}
                              onClick={() => openEditModal(ticket)}
                            >
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              disabled={isBusy}
                              onClick={() => void handleDelete(ticket)}
                            >
                              Hapus
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Jira-style Ticket Detail & Comments Modal */}
      {detailTicket && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ticket-detail-title"
          onClick={closeDetailModal}
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-2xl"
          >
            {/* Top bar */}
            <div className="flex items-center justify-between border-b border-line px-6 py-4">
              <div className="flex items-center gap-2">
                <span className="rounded bg-neutral-100 px-2 py-0.5 font-mono text-xs font-semibold text-neutral-800">
                  {detailTicket.code}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${siteBadgeClass(
                    detailTicket.site,
                  )}`}
                >
                  Feast {SITE_LABELS[detailTicket.site]}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(
                    detailTicket.status,
                  )}`}
                >
                  {TICKET_STATUS_LABELS[detailTicket.status]}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => openEditModal(detailTicket)}
                >
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  disabled={busyId === detailTicket.id}
                  onClick={() => void handleDelete(detailTicket)}
                >
                  Hapus
                </Button>
                <button
                  type="button"
                  aria-label="Tutup detail ticket"
                  onClick={closeDetailModal}
                  className="ml-1 cursor-pointer rounded-md p-1.5 text-muted hover:bg-neutral-100 hover:text-black"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Two-column body */}
            <div className="grid flex-1 grid-cols-1 overflow-y-auto md:grid-cols-3">
              {/* Left column: Title, Description, Comments */}
              <div className="space-y-6 border-b border-line p-6 md:col-span-2 md:border-r md:border-b-0">
                <div>
                  <h2
                    id="ticket-detail-title"
                    className="font-display text-xl font-bold leading-snug text-ink"
                  >
                    {detailTicket.title}
                  </h2>
                  <div className="mt-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                      Deskripsi
                    </p>
                    <p className="mt-1.5 whitespace-pre-wrap rounded-lg border border-neutral-200 bg-neutral-50/70 p-3 text-sm leading-relaxed text-ink">
                      {detailTicket.description || "Tidak ada deskripsi."}
                    </p>
                  </div>
                </div>

                {/* Activity / Comments */}
                <div className="border-t border-line pt-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
                      Komentar ({detailTicket.comments?.length ?? detailTicket.commentCount ?? 0})
                    </h3>
                  </div>

                  {/* Comment Composer */}
                  <form onSubmit={handleAddComment} className="space-y-2">
                    <textarea
                      rows={3}
                      maxLength={2000}
                      value={commentBody}
                      onChange={(event) => setCommentBody(event.target.value)}
                      onKeyDown={(event) => {
                        if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                          event.preventDefault();
                          void handleAddComment(event);
                        }
                      }}
                      placeholder="Tambahkan komentar... (Ctrl+Enter untuk kirim)"
                      className={`${inputClass} h-auto py-2`}
                    />
                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        size="sm"
                        disabled={commentBusy || !commentBody.trim()}
                      >
                        {commentBusy ? "Mengirim..." : "Kirim Komentar"}
                      </Button>
                    </div>
                  </form>

                  {/* Comment List */}
                  <div className="mt-4 space-y-3">
                    {detailLoading && !detailTicket.comments ? (
                      <div className="flex items-center justify-center py-4 text-muted">
                        <Spinner className="size-6" />
                      </div>
                    ) : !detailTicket.comments ||
                      detailTicket.comments.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-neutral-200 p-4 text-center text-xs text-muted">
                        Belum ada komentar pada ticket ini.
                      </p>
                    ) : (
                      detailTicket.comments.map((comment) => {
                        const canDeleteComment =
                          auth.role === "ADMIN" ||
                          auth.username === comment.author;

                        return (
                          <div
                            key={comment.id}
                            className="rounded-xl border border-line bg-neutral-50/60 p-3.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-black text-[10px] font-bold text-white">
                                  {initials(comment.author)}
                                </span>
                                <span className="text-xs font-semibold text-ink">
                                  {comment.author}
                                </span>
                                <span className="rounded bg-neutral-200 px-1.5 py-0.5 text-[10px] font-medium text-neutral-700">
                                  {comment.authorRole}
                                </span>
                              </div>

                              <div className="flex items-center gap-2">
                                <span className="text-[11px] text-muted">
                                  {formatDateTime(comment.createdAt)}
                                </span>
                                {canDeleteComment && (
                                  <button
                                    type="button"
                                    disabled={commentBusy}
                                    onClick={() =>
                                      void handleDeleteComment(comment.id)
                                    }
                                    className="cursor-pointer text-[11px] font-medium text-neutral-500 hover:text-black disabled:opacity-50"
                                  >
                                    Hapus
                                  </button>
                                )}
                              </div>
                            </div>
                            <p className="mt-2 whitespace-pre-wrap pl-8 text-sm leading-relaxed text-ink">
                              {comment.body}
                            </p>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              {/* Right column: Jira-style Details Sidebar */}
              <aside className="space-y-4 bg-neutral-50/50 p-6">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Detail Ticket
                </h3>

                <Field label="Status">
                  <select
                    disabled={busyId === detailTicket.id}
                    value={detailTicket.status}
                    onChange={(event) =>
                      void handleDetailPatch(detailTicket.id, {
                        status: event.target.value as TicketStatus,
                      })
                    }
                    className={inputClass}
                  >
                    <option value="UNSOLVED">Unsolved</option>
                    <option value="SOLVED">Solved</option>
                  </select>
                </Field>

                <Field label="Assignee (Admin)">
                  <div className="space-y-2">
                    <select
                      disabled={busyId === detailTicket.id}
                      value={detailTicket.assigneeId ?? ""}
                      onChange={(event) =>
                        void handleDetailPatch(detailTicket.id, {
                          assigneeId: event.target.value || null,
                        })
                      }
                      className={inputClass}
                    >
                      <option value="">Belum ditugaskan</option>
                      {assignees.map((admin) => (
                        <option key={admin.id} value={admin.id}>
                          {admin.username}
                        </option>
                      ))}
                    </select>
                    {isFullAdmin && updatingAssigneeId === detailTicket.id && (
                      <Badge variant="secondary">
                        <Spinner data-icon="inline-start" />
                        Updating
                      </Badge>
                    )}
                  </div>
                </Field>

                <Field label="Lokasi Feast">
                  <select
                    disabled={busyId === detailTicket.id || Boolean(lockedSite)}
                    value={detailTicket.site}
                    onChange={(event) =>
                      void handleDetailPatch(detailTicket.id, {
                        site: event.target.value as Site,
                      })
                    }
                    className={inputClass}
                  >
                    <option value="BARAT">Feast Barat</option>
                    <option value="UTARA">Feast Utara</option>
                  </select>
                </Field>

                <div className="space-y-2 border-t border-line pt-4 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-muted">Pelapor</span>
                    <span className="font-medium text-ink">
                      {detailTicket.createdBy}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted">Dibuat</span>
                    <span className="font-medium text-ink">
                      {formatDateTime(detailTicket.createdAt)}
                    </span>
                  </div>
                  {detailTicket.solvedAt && (
                    <div className="flex justify-between gap-2">
                      <span className="text-muted">Diselesaikan</span>
                      <span className="font-medium text-emerald-700">
                        {formatDateTime(detailTicket.solvedAt)}
                      </span>
                    </div>
                  )}
                </div>
              </aside>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ticket-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl border border-line bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-line pb-3">
              <div>
                <h2
                  id="ticket-modal-title"
                  className="font-display text-lg font-bold"
                >
                  {editing ? `Edit ${editing.code}` : "Buat Ticket Baru"}
                </h2>
                <p className="text-xs text-muted">
                  Pilih lokasi Feast dan tugaskan ke Admin yang bertanggung
                  jawab.
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup modal"
                onClick={closeModal}
                className="cursor-pointer rounded-md p-1 text-muted hover:bg-neutral-100 hover:text-black"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <Field label="Judul Ticket">
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={form.title}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, title: event.target.value }))
                  }
                  placeholder="Contoh: Kabel SDI kamera 2 putus saat ibadah"
                  className={inputClass}
                />
              </Field>

              <Field label="Deskripsi (Opsional)">
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={form.description}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      description: event.target.value,
                    }))
                  }
                  placeholder="Jelaskan detail kendala atau kebutuhan tindak lanjut..."
                  className={`${inputClass} h-auto py-2`}
                />
              </Field>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Lokasi Feast">
                  <select
                    disabled={Boolean(lockedSite)}
                    value={lockedSite ?? form.site}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        site: event.target.value as Site,
                      }))
                    }
                    className={inputClass}
                  >
                    <option value="BARAT">Feast Barat</option>
                    <option value="UTARA">Feast Utara</option>
                  </select>
                </Field>

                <Field label="Status">
                  <select
                    value={form.status}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        status: event.target.value as TicketStatus,
                      }))
                    }
                    className={inputClass}
                  >
                    <option value="UNSOLVED">Unsolved</option>
                    <option value="SOLVED">Solved</option>
                  </select>
                </Field>
              </div>

              <Field label="Assignee (Role Admin)">
                <select
                  value={form.assigneeId}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      assigneeId: event.target.value,
                    }))
                  }
                  className={inputClass}
                >
                  <option value="">Belum ditugaskan</option>
                  {assignees.map((admin) => (
                    <option key={admin.id} value={admin.id}>
                      {admin.username}
                    </option>
                  ))}
                </select>
              </Field>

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
                      : "Buat Ticket"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
          onClick={() => {
            if (busyId !== deleteTarget.id) setDeleteTarget(null);
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-ticket-title"
            className="w-full max-w-md overflow-hidden rounded-xl border border-line bg-white shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start gap-4 p-6">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-red-200 bg-red-50 text-red-600">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="h-5 w-5"
                >
                  <path d="M3 6h18" />
                  <path d="M8 6V4h8v2" />
                  <path d="M19 6l-1 14H6L5 6" />
                  <path d="M10 11v6" />
                  <path d="M14 11v6" />
                </svg>
              </div>

              <div className="min-w-0 flex-1">
                <h2
                  id="delete-ticket-title"
                  className="text-base font-semibold text-ink"
                >
                  Hapus Ticket?
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  Apakah Anda yakin ingin menghapus ticket{" "}
                  <span className="font-semibold text-ink">
                    {deleteTarget.code}
                  </span>{" "}
                  (&ldquo;{deleteTarget.title}&rdquo;)? Tindakan ini tidak dapat
                  dibatalkan.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-line bg-neutral-50/70 px-6 py-4">
              <Button
                type="button"
                variant="ghost"
                disabled={busyId === deleteTarget.id}
                onClick={() => setDeleteTarget(null)}
              >
                Batal
              </Button>
              <button
                type="button"
                disabled={busyId === deleteTarget.id}
                onClick={() => void confirmDelete()}
                className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-red-600 px-3.5 text-sm font-medium text-white transition outline-none hover:bg-red-700 focus-visible:ring-2 focus-visible:ring-red-500/40 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busyId === deleteTarget.id ? "Menghapus..." : "Hapus Ticket"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
