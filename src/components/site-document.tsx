import type { Metadata, Viewport } from "next";
import { Fredoka, Nunito_Sans } from "next/font/google";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { seoPages, siteName, siteUrl } from "@/lib/seo";
import { socialImageUrl } from "@/lib/site-identity";
import { LocaleProvider } from "@/i18n/provider";
import { I18nElement } from "@/i18n/elements";
import { getMessages } from "@/i18n/dictionaries";
import { alternateLanguages, type Locale } from "@/i18n/config";
import { adMode, adPublisher } from "@/lib/ads/config";
import "@/app/globals.css";
import "@/app/ads.css";

const display = Fredoka({ subsets: ["latin"], variable: "--font-display", weight: ["500", "600", "700"] });
const body = Nunito_Sans({ subsets: ["latin"], variable: "--font-body", weight: ["400", "600", "700", "800"] });
const ahrefsAnalyticsSrc = "https://analytics.ahrefs.com/analytics.js";
const ahrefsAnalyticsKey = "9FgL6cL8Tu31DN6c7YYLRQ";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: seoPages.home.title, template: "%s" },
  description: seoPages.home.description,
  alternates: { canonical: "/", languages: alternateLanguages("/", siteUrl) },
  applicationName: siteName,
  creator: siteName,
  publisher: siteName,
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  icons: {
    icon: [{ url: "/favicon.png", type: "image/png", sizes: "96x96" }],
    apple: [{ url: "/apple-touch-icon.png", type: "image/png", sizes: "180x180" }],
  },
  openGraph: {
    title: seoPages.home.title,
    description: seoPages.home.description,
    url: "/",
    siteName,
    type: "website",
    locale: "en_US",
    images: [{ url: socialImageUrl, alt: siteName }],
  },
  twitter: {
    card: "summary_large_image",
    title: seoPages.home.title,
    description: seoPages.home.description,
    images: [socialImageUrl],
  },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#d94f3f", colorScheme: "light dark" };

export function SiteDocument({ children, locale = "en", monetized = false }: Readonly<{ children: React.ReactNode; locale?: Locale; monetized?: boolean }>) {
  return (
    <html lang={locale} className={`${display.variable} ${body.variable}`}>
      <head>
        <script
          src={ahrefsAnalyticsSrc}
          data-key={ahrefsAnalyticsKey}
          async
        />
        {monetized && adMode === "live" ? (
          <script
            async
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adPublisher}`}
            crossOrigin="anonymous"
          />
        ) : null}
      </head>
      <body>
        <LocaleProvider locale={locale} messages={getMessages(locale)}>
        <I18nElement as="a" className="skip-link" href="#main-content">Skip to content</I18nElement>
        <SiteHeader />
        <main id="main-content">{children}</main>
        <SiteFooter monetized={monetized} />
        </LocaleProvider>
      </body>
    </html>
  );
}
