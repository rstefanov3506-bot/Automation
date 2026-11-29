import type { Metadata } from "next";
import "@fontsource-variable/onest";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/rubik";
import "../../globals.css";

// Separate root layout: no site header/footer, no consent banner, no
// background animation. Never indexed (also X-Robots-Tag in next.config and
// Disallow in robots.ts).
export const metadata: Metadata = {
  title: "Noxlytics - табло",
  robots: { index: false, follow: false, nocache: true },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bg" className="dark h-full antialiased">
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
