import type { Metadata, Viewport } from "next";
import "./globals.css";
import { MunshiProvider } from "@/components/MunshiProvider";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "Munshi — Kiryana Khata & Hisaab",
  description:
    "Pakistani kiryana dukaandaron ke liye 100% free, offline-first udhaar aur hisaab app.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Munshi",
  },
};

export const viewport: Viewport = {
  themeColor: "#1E3A8A",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ur-Latn" dir="ltr">
      <body className="font-sans antialiased">
        <MunshiProvider>
          <AppShell>{children}</AppShell>
        </MunshiProvider>
      </body>
    </html>
  );
}
