"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { canAccessTickets } from "@/lib/labels";

const publicLinks = [
  { href: "/", label: "Dashboard" },
  { href: "/jadwal", label: "Jadwal" },
  { href: "/anggota", label: "Anggota" },
  { href: "/gear", label: "Gear" },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const auth = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutMode, setLogoutMode] = useState<"home" | "stay" | null>(null);
  const [logoutBusy, setLogoutBusy] = useState(false);

  const logoutConfirmOpen = logoutMode !== null;

  useEffect(() => {
    if (!logoutConfirmOpen || logoutBusy) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setLogoutMode(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [logoutBusy, logoutConfirmOpen]);

  async function confirmLogout() {
    if (!logoutMode || logoutBusy) return;
    const redirectHome = logoutMode === "home";
    setLogoutBusy(true);
    try {
      await auth.logout();
      setLogoutMode(null);
      if (redirectHome) {
        router.push("/");
      }
    } finally {
      setLogoutBusy(false);
    }
  }

  const links =
    auth.ready && canAccessTickets(auth.role)
      ? [...publicLinks, { href: "/ticket", label: "Ticket" }]
      : publicLinks;

  const sidebarContent = (
    <div className="flex h-full flex-col px-4 py-6">
      <Link
        href="/"
        onClick={() => setMobileOpen(false)}
        className="px-2 pb-6"
      >
        <p className="font-display text-xl font-bold leading-none">
          Broadcast Team App
        </p>
        <p className="mt-1 text-[11px] tracking-[0.18em] text-neutral-400">
          FEAST JAKARTA
        </p>
      </Link>

      <nav className="flex flex-1 flex-col gap-1.5">
        {links.map((link) => {
          const active =
            link.href === "/"
              ? pathname === "/"
              : pathname.startsWith(link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className={`rounded-full px-4 py-2 text-sm transition ${
                active
                  ? "bg-white font-semibold text-black"
                  : "text-neutral-300 hover:bg-neutral-800 hover:text-white"
              }`}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto space-y-2 border-t border-neutral-800 pt-4">
        {auth.ready && auth.canManageMaintenance && (
          <button
            type="button"
            disabled={auth.maintenanceBusy}
            aria-pressed={auth.maintenance}
            onClick={() => {
              void auth.toggleMaintenance();
            }}
            className={`flex w-full cursor-pointer items-center justify-between rounded-full px-4 py-2 text-left text-sm transition outline-none focus-visible:ring-2 focus-visible:ring-white/40 disabled:cursor-not-allowed disabled:opacity-50 ${
              auth.maintenance
                ? "bg-amber-400 font-semibold text-black hover:bg-amber-300"
                : "border border-neutral-700 text-neutral-200 hover:bg-neutral-800 hover:text-white"
            }`}
          >
            <span>Maintenance</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold tracking-wide ${
                auth.maintenance
                  ? "bg-black text-amber-300"
                  : "bg-neutral-800 text-neutral-300"
              }`}
            >
              {auth.maintenanceBusy
                ? "..."
                : auth.maintenance
                  ? "ON"
                  : "OFF"}
            </span>
          </button>
        )}

        {auth.ready && auth.username ? (
          <button
            type="button"
            className="w-full cursor-pointer rounded-full px-4 py-2 text-left text-sm text-neutral-300 transition outline-none hover:bg-neutral-800 hover:text-white focus-visible:ring-2 focus-visible:ring-white/40"
            onClick={() => {
              setMobileOpen(false);
              setLogoutMode("home");
            }}
          >
            Keluar ({auth.username})
          </button>
        ) : (
          <Link
            href="/login"
            onClick={() => setMobileOpen(false)}
            className={`block rounded-full px-4 py-2 text-sm transition ${
              pathname.startsWith("/login")
                ? "bg-white font-semibold text-black"
                : "text-neutral-300 hover:bg-neutral-800 hover:text-white"
            }`}
          >
            Login Admin &amp; PIC
          </Link>
        )}
      </div>
    </div>
  );

  const showMaintenancePopup =
    auth.ready &&
    auth.maintenanceReady &&
    auth.maintenance &&
    !auth.canManageMaintenance &&
    !pathname.startsWith("/login");

  return (
    <div className="min-h-screen md:flex">
      {/* Mobile top bar */}
      <header className="flex items-center gap-3 border-b border-neutral-800 bg-black px-4 py-3 text-white md:hidden">
        <button
          type="button"
          aria-label={mobileOpen ? "Tutup navigasi" : "Buka navigasi"}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((prev) => !prev)}
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-neutral-700 text-neutral-200 transition outline-none hover:bg-neutral-800 focus-visible:ring-2 focus-visible:ring-white/40"
        >
          {mobileOpen ? (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          ) : (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          )}
        </button>
        <Link href="/" onClick={() => setMobileOpen(false)}>
          <p className="font-display text-lg font-bold leading-none">
            Broadcast Team App
          </p>
          <p className="mt-1 text-[10px] tracking-[0.18em] text-neutral-400">
            FEAST JAKARTA
          </p>
        </Link>
      </header>

      {/* Mobile drawer backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left sidebar (drawer on mobile, sticky on desktop) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 border-r border-neutral-800 bg-black text-white transition-transform duration-200 md:sticky md:top-0 md:z-auto md:h-screen md:shrink-0 md:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {sidebarContent}
      </aside>

      <main className="min-w-0 flex-1 px-4 py-8 md:px-8">
        <div className="mx-auto max-w-6xl">
          {auth.canManageMaintenance && auth.maintenance && (
            <div
              role="status"
              className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400 bg-amber-50 px-4 py-2.5 text-sm text-amber-950"
            >
              <span>
                <strong>Mode Maintenance aktif</strong> — pengguna lain melihat
                notifikasi &ldquo;Under Maintenance&rdquo;.
              </span>
              <button
                type="button"
                disabled={auth.maintenanceBusy}
                onClick={() => void auth.toggleMaintenance()}
                className="inline-flex h-8 cursor-pointer items-center justify-center rounded-lg bg-black px-3 text-xs font-semibold text-amber-300 transition outline-none hover:bg-neutral-800 focus-visible:ring-2 focus-visible:ring-black/30 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {auth.maintenanceBusy ? "Memproses..." : "Matikan Maintenance"}
              </button>
            </div>
          )}
          {children}
        </div>
      </main>

      {showMaintenancePopup && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="maintenance-title"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-line bg-card p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-neutral-300 bg-neutral-100 text-black">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-6 w-6"
                aria-hidden="true"
              >
                <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
              </svg>
            </div>
            <h2
              id="maintenance-title"
              className="mt-4 font-display text-2xl font-bold text-ink"
            >
              Under Maintenance
            </h2>
            <p className="mt-2 text-sm text-muted">
              Sistem sedang dalam pemeliharaan. Anda tidak dapat melakukan
              aktivitas apa pun untuk sementara waktu.
            </p>
            <div className="mt-5 flex justify-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="cursor-pointer text-muted underline underline-offset-4 hover:text-ink"
              >
                Refresh
              </button>
              {auth.username && (
                <button
                  type="button"
                  onClick={() => setLogoutMode("stay")}
                  className="cursor-pointer text-muted underline underline-offset-4 hover:text-ink"
                >
                  Keluar ({auth.username})
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {logoutConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-confirm-title"
          aria-describedby="logout-confirm-desc"
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={() => {
            if (!logoutBusy) setLogoutMode(null);
          }}
        >
          <div
            className="animate-toast-in w-full max-w-sm rounded-2xl bg-card p-6 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.28),0_1px_3px_rgba(0,0,0,0.08)] ring-1 ring-neutral-200/70 sm:p-7"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-black text-white shadow-[0_8px_20px_-8px_rgba(0,0,0,0.45)]">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </div>

            <h2
              id="logout-confirm-title"
              className="font-display text-xl font-bold tracking-[-0.02em] text-ink"
            >
              Keluar dari akun?
            </h2>
            <p
              id="logout-confirm-desc"
              className="mt-1.5 text-sm leading-relaxed text-muted"
            >
              Anda akan keluar dari akun{" "}
              <span className="font-semibold text-ink">
                {auth.username ?? "ini"}
              </span>
              . Anda perlu masuk kembali untuk mengakses fitur pengurus.
            </p>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={logoutBusy}
                onClick={() => setLogoutMode(null)}
                className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center rounded-xl border border-neutral-200 bg-white px-4 text-sm font-medium text-ink transition outline-none hover:bg-neutral-50 focus-visible:ring-2 focus-visible:ring-black/20 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={logoutBusy}
                onClick={() => void confirmLogout()}
                className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-black px-4 text-sm font-semibold text-white transition outline-none hover:bg-neutral-800 focus-visible:ring-2 focus-visible:ring-black/30 focus-visible:ring-offset-1 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {logoutBusy ? (
                  <>
                    <svg
                      className="h-4 w-4 animate-spin"
                      viewBox="0 0 24 24"
                      fill="none"
                      aria-hidden="true"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="3"
                      />
                      <path
                        className="opacity-90"
                        fill="currentColor"
                        d="M4 12a8 8 0 0 1 8-8v3a5 5 0 0 0-5 5H4z"
                      />
                    </svg>
                    <span>Keluar...</span>
                  </>
                ) : (
                  "Ya, Keluar"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
