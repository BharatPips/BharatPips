import type { Metadata } from "next";
import { IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex-sans",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-mono",
  display: "swap",
});
import "./globals.css";
import { PlatformProvider } from "@/modules/auth/platformStore";

export const metadata: Metadata = {
  icons: {
    icon: [{ url: "/bp-mark.png?v=4", type: "image/png" }, { url: "/icon.png?v=4", type: "image/png" }],
    apple: [{ url: "/apple-icon.png?v=4", type: "image/png" }],
    shortcut: ["/favicon.ico?v=4"],
  },
  title: "BharatPips",
  description: "Trading competitions, battles, and live market terminal.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="light" className={`${plexSans.variable} ${plexMono.variable}`}>
      <body className="font-sans antialiased overflow-x-hidden">
        <PlatformProvider>{children}</PlatformProvider>
      </body>
    </html>
  );
}
