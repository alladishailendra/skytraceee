
import type { Metadata } from "next";
import "./globals.css";
import { AppShell } from "@/components/layout/app-shell";

export const metadata: Metadata = {
  title: {
    default: "SKYTRACE | Astronomy Research Platform",
    template: "%s | SKYTRACE",
  },
  description:
    "Explore astronomical observations, analyse sky images and manage scientific research with SKYTRACE.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
