"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/auth-provider";

const links = [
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

  const sidebarContent = (
    <div className="flex h-full flex-col px-4 py-6">
      <Link
        href="/"
        onClick={() => setMobileOpen(false)}
        className="px-2 pb-6"
      >
        <p className="font-display text-xl font-bold leading-none">
          Broadcast Team
        </p>
        <p className="mt-1 text-[11px] tracking-[0.18em] text-neutral-400">
          LOJF CAMPER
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

      <div className="mt-auto border-t border-neutral-800 pt-4">
        {auth.ready && auth.username ? (
          <button
            type="button"
            className="w-full rounded-full px-4 py-2 text-left text-sm text-neutral-300 transition hover:bg-neutral-800 hover:text-white"
            onClick={() => {
              setMobileOpen(false);
              void auth.logout().then(() => router.push("/"));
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
            Masuk admin
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen md:flex">
      {/* Mobile top bar */}
      <header className="flex items-center justify-between border-b border-neutral-800 bg-black px-4 py-3 text-white md:hidden">
        <Link href="/" onClick={() => setMobileOpen(false)}>
          <p className="font-display text-lg font-bold leading-none">
            Broadcast Team
          </p>
          <p className="mt-1 text-[10px] tracking-[0.18em] text-neutral-400">
            LOJF CAMPER
          </p>
        </Link>
        <button
          type="button"
          aria-label="Toggle navigasi"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((prev) => !prev)}
          className="rounded-lg border border-neutral-700 px-3 py-1.5 text-sm text-neutral-200 hover:bg-neutral-800"
        >
          {mobileOpen ? "Tutup" : "Menu"}
        </button>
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
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
