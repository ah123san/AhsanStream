import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ahsan Stream — Find your next story",
  description: "Discover movies and series on Ahsan Stream. Explore a free collection of open films.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
