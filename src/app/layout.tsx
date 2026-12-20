import type { Metadata, Viewport } from "next";
import "./globals.css";
import { MunshiProvider } from "@/components/MunshiProvider";
import { AppShell } from "@/components/AppShell";

const rawSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
const siteUrl =
  rawSiteUrl && /^https?:\/\//i.test(rawSiteUrl)
    ? rawSiteUrl.replace(/\/+$/, "")
    : "https://munshi-app.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Munshi — Kiryana Store Ka Digital Khata & Hisab",
  description:
    "Pakistani kiryana dukaandaron ke liye 100% free, offline-first digital khata, udhaar, POS sale, stock aur munafa hisab app.",
  keywords: [
    "Munshi",
    "kiryana khata",
    "digital khata Pakistan",
    "udhaar app",
    "kiryana POS",
    "offline hisab",
    "dukaan hisab kitab",
  ],
  openGraph: {
    title: "Munshi — Kiryana Store Ka Digital Khata & Hisab",
    description:
      "Udhaar, POS sale, stock aur rozana munafa apne phone par aasani se rakhein — bina internet ke bhi.",
    url: siteUrl,
    siteName: "Munshi",
    locale: "ur_PK",
    type: "website",
    images: [
      {
        url: "/icon.svg",
        width: 512,
        height: 512,
        alt: "Munshi Kiryana Digital Khata App Icon",
      },
    ],
  },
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
