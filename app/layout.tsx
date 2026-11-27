import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  metadataBase: new URL("https://bolkarar.web.app"),
  title: "BolKarar — Your work. Your word.",
  description:
    "A voice-first work record for daily-wage workers. Speak the terms, review the agreement and keep track of every day and payment.",
  twitter: {
    card: "summary_large_image",
    title: "BolKarar — Your work. Your word.",
    images: ["/og.png"],
  },
  openGraph: {
    images: ["/og.png"],
    title: "BolKarar — Your work. Your word.",
    description: "Speak the terms. Remember the work. Know the balance.",
  },
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
