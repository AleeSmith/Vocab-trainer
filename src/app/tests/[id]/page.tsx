import { Suspense } from "react";
import Runner from "./Runner";

export default function Page() {
  return (
    <Suspense fallback={<p role="status" className="p-6 text-sm">Yüklənir...</p>}>
      <Runner />
    </Suspense>
  );
}
