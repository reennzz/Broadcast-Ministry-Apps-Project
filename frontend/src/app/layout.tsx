import type { Metadata } from "next";
import { AuthProvider } from "@/components/auth-provider";
import { Shell } from "@/components/shell";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: "Broadcast Team App",
  description:
    "Jadwal pelayanan, progres bulanan, dan katalog gear Broadcast Team App.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="antialiased">
        <AuthProvider>
          <Shell>{children}</Shell>
          <Toaster position="bottom-right" />
        </AuthProvider>
      </body>
    </html>
  );
}
