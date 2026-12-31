// Magic UI «Shine Border»: kartın kənarında yavaş dövr edən işıq (yalnız CSS)
import React from "react";

export default function ShineBorder({ colors, width = 2, duration = 14 }: { colors: string[]; width?: number; duration?: number }) {
  return (
    <div
      aria-hidden="true"
      className="motion-safe:animate-shine pointer-events-none absolute inset-0 rounded-[inherit]"
      style={{
        "--duration": `${duration}s`,
        backgroundImage: `radial-gradient(transparent, transparent, ${colors.join(",")}, transparent, transparent)`,
        backgroundSize: "300% 300%",
        mask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
        maskComposite: "exclude",
        padding: width,
      } as React.CSSProperties}
    />
  );
}
