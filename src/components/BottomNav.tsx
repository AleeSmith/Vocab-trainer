"use client";

// Telefonda aşağı menyu. Test və canlı oyun gedərkən göstərilmir
import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  ["/", "🏠", "Ana səhifə"],
  ["/search", "🔎", "Axtar"],
  ["/review", "🔁", "Təkrar"],
  ["/me", "📊", "Nəticələrim"],
] as const;

export default function BottomNav() {
  const path = usePathname();
  return (
    <div className="phone-only">
      <div aria-hidden="true" className="bottom-space" />
      <nav aria-label="Aşağı menyu" className="bottom-nav">
        {ITEMS.map(([href, icon, label]) => (
          <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>
            <span aria-hidden="true">{icon}</span>
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
