import type { Metadata } from "next";
import "@fontsource/caladea/400.css";
import "@fontsource/caladea/700.css";
import "./globals.css";

export const metadata: Metadata = { title: "Assignment Maker", robots: { index: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
