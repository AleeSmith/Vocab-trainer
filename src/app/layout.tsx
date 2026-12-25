import type { Metadata } from "next";
import { Handjet } from "next/font/google";
import "./globals.css";

const handjet = Handjet({
  variable: "--font-handjet",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: "Vocab Quest",
  description: "İngilis sözlərini Azərbaycan dilində öyrənin",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="az"
      className={`${handjet.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
