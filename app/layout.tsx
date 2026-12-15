import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

const appUrl = process.env.APP_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "TokenPilot — Cut Your LLM Bill Without Guesswork | Meterline",
    template: "%s | TokenPilot",
  },
  description:
    "Compare AI models across 6 providers, uncover hidden savings from prompt caching, batch pricing, and routing, and optimize LLM API spend deterministically.",
  openGraph: {
    title: "TokenPilot — Spend less. Build more.",
    description:
      "Deterministic LLM API cost optimizer built for engineering teams and founders. No login required.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "TokenPilot — Spend less. Build more.",
    description:
      "Compare AI models across 6 providers and uncover verified LLM API cost savings.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body className="flex min-h-screen flex-col bg-white text-navy-950 antialiased">
        <Navbar />
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
