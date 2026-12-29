import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { AuthProvider } from "@/components/auth-provider";
import { Shell } from "@/components/shell";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-geist",
});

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
    <html lang="id" className={geist.variable}>
      <body className="font-sans antialiased">
        <AuthProvider>
          <Shell>{children}</Shell>
          <Toaster position="bottom-right" />
        </AuthProvider>
      </body>
    </html>
  );
}
