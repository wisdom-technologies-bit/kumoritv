import type { Metadata } from "next";
import "./globals.css";
import "./design-system.css";
import SiteFooter from "@/components/site-footer";
import { ToastProvider } from "@/components/toast-provider";
import ThemeProvider from "@/components/theme-provider";

export const metadata: Metadata = {
  title: { default: "KumoriTV — Find your kind of wonder", template: "%s · KumoriTV" },
  description: "Discover anime worlds, keep your watchlist close, and find your next favourite on KumoriTV.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://kumoritv.top"),
  applicationName: "KumoriTV",
  openGraph: {
    title: "KumoriTV",
    description: "Find your kind of wonder.",
    siteName: "KumoriTV",
    type: "website"
  }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><a className="skip-link" href="#main-content">Skip to content</a><ThemeProvider><ToastProvider><div id="main-content" tabIndex={-1}>{children}</div><SiteFooter /></ToastProvider></ThemeProvider></body></html>;
}
