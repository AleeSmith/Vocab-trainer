import type { Metadata } from "next";
import { Handjet, Inter } from "next/font/google";
import { APP_NAME, GAME } from "./game";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin", "latin-ext"] });
const handjet = Handjet({ variable: "--font-handjet", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: APP_NAME,
  description: "İngilis sözlərini Azərbaycan dilində öyrənin",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="az" data-game={GAME ? "" : undefined} className={`${inter.variable} ${GAME ? handjet.variable : ""} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
