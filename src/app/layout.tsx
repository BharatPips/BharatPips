import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PlatformProvider } from "@/modules/auth/platformStore";

export const metadata: Metadata = {
  title: "BharatPips — Skill Battles, Competitions & Trading Terminal",
  description: "India budget skill battles, competitions, BP wallet, KYC & trading terminal",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#0B0E14",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="bg-[#0B0E14] text-slate-100 antialiased selection:bg-emerald-500/30 selection:text-emerald-200">
        <PlatformProvider>{children}</PlatformProvider>
      </body>
    </html>
  );
}
