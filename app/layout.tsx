import type { Metadata } from "next";
import "@fontsource-variable/dm-sans";
import "@fontsource/instrument-serif";
import "./globals.css";

export const metadata: Metadata = {
  title: "GradPath | Your higher studies workspace",
  description: "Discover programs and manage your higher education applications in one place.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
