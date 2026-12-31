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
    <html lang="az" suppressHydrationWarning data-game={GAME ? "" : undefined} className={`${inter.variable} ${GAME ? handjet.variable : ""} h-full antialiased`}>
      <head>
        {/* Seçilmiş rejim ilk çəkilişdən əvvəl tətbiq olunur ki, ekran yanıb-sönməsin */}
        <script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem("vocab_theme")==="dark")document.documentElement.dataset.theme="dark"}catch(e){}` }} />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
