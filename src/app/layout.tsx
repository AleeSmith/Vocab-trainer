import type { Metadata } from "next";
import { Handjet } from "next/font/google";
import { APP_NAME, GAME } from "./game";
import RoleSwitch from "./RoleSwitch";
import "./globals.css";

const handjet = Handjet({
  variable: "--font-handjet",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: APP_NAME,
  description: "İngilis sözlərini Azərbaycan dilində öyrənin",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="az"
      data-game={GAME ? "" : undefined}
      className={`${GAME ? handjet.variable : ""} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}<RoleSwitch /></body>
    </html>
  );
}
