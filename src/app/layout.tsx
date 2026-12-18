import type { Metadata } from "next";
import { Noto_Naskh_Arabic, Playfair_Display, Space_Grotesk } from "next/font/google";
import "./globals.css";
import NavBar from "../components/NavBar";
import ServiceWorker from "../components/ServiceWorker";
import PwaInstallPrompt from "../components/PwaInstallPrompt";
import SplashScreen from "../components/SplashScreen";
import SupabaseGuestSession from "../components/SupabaseGuestSession";
import { I18nProvider } from "../lib/i18n";
import { SITE_URL } from "../lib/site";

import Script from "next/script";

const display = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-display"
});

const sans = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-sans"
});

const arabic = Noto_Naskh_Arabic({
  subsets: ["arabic"],
  variable: "--font-arabic"
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "R-Ramadhan - Your Personal Ramadan Companion",
    template: "%s | R-Ramadhan"
  },
  description: "Experience a more organized and spiritual Ramadan with R-Ramadhan. Tracker, Quran, Hadith, Quiz, and health features all in one place.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "R-Ramadhan"
  },
  keywords: ["Ramadan", "Islamic App", "Ramadan Calendar", "Quran", "Hadith", "Ramadan Tracker", "Zakat Calculator"],
  authors: [{ name: "R-Ramadhan Team" }],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "R-Ramadhan",
    description: "Your personal Ramadan companion for a spiritual journey.",
    url: SITE_URL,
    siteName: "R-Ramadhan",
    locale: "en_US",
    type: "website",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "R-Ramadhan - Your personal Ramadan companion"
      }
    ]
  },
  twitter: {
    card: "summary_large_image",
    title: "R-Ramadhan",
    description: "Your personal Ramadan companion",
    images: ["/og-image.png"],
  },
  icons: {
    icon: [
      { url: "/favicon.png?v=2", type: "image/png", sizes: "512x512" },
      { url: "/favicon.ico?v=2", type: "image/x-icon" }
    ],
    apple: "/icons/icon-192.png",
  }
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "name": "R-Ramadhan",
  "url": SITE_URL,
  "image": `${SITE_URL}/og-image.png`,
  "description": "Your personal Ramadan companion for a spiritual journey.",
  "potentialAction": {
    "@type": "SearchAction",
    "target": `${SITE_URL}/search?q={search_term_string}`,
    "query-input": "required name=search_term_string"
  }
};

export const viewport = {
  themeColor: "#071B1B",
};

import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${arabic.variable}`}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {process.env.NEXT_PUBLIC_GA_ID && (
          <>
            <Script
              async
              src={`https://www.googletagmanager.com/gtag/js?id=${process.env.NEXT_PUBLIC_GA_ID}`}
              strategy="afterInteractive"
            />
            <Script id="google-analytics" strategy="afterInteractive">
              {`
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                gtag('js', new Date());
                gtag('config', '${process.env.NEXT_PUBLIC_GA_ID}');
              `}
            </Script>
          </>
        )}
      </head>
      <body className="min-h-screen font-sans">
        <I18nProvider>
          <SplashScreen />
          <div className="ramadan-shell ramadan-pattern min-h-screen">
            <ServiceWorker />
            <PwaInstallPrompt />
            <SupabaseGuestSession />
            <NavBar />
            <div className="pattern min-h-screen">
              <div className="ornament-overlay min-h-screen">
                {children}
                <Analytics />
                <SpeedInsights />
              </div>
            </div>
          </div>
        </I18nProvider>
      </body>
    </html>
  );
}
