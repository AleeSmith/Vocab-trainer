"use client";

// Planlar səhifəsində: müəllim statusu istəyi. Statusu admin verir
import React, { useEffect, useState } from "react";
import Link from "next/link";
import FeedbackButton from "@/components/feedback/FeedbackButton";
import type { Account } from "@/app/AuthScreen";

export default function TeacherRequest() {
  const [account, setAccount] = useState<Account | null | undefined>(undefined); // undefined: hələ oxunur
  useEffect(() => {
    fetch("/api/auth")
      .then((res) => res.json())
      .then((data) => setAccount(data.account ?? null))
      .catch(() => setAccount(null));
  }, []);

  if (account === undefined) return <span className="btn btn-secondary" aria-busy="true">Yüklənir...</span>;
  if (!account) return <Link href="/" className="btn btn-secondary">Əvvəlcə qeydiyyatdan keçin</Link>;
  if (account.isTeacher || account.isAdmin) return <Link href="/teacher" className="btn btn-secondary">Müəllim panelinə keç</Link>;
  return <FeedbackButton form="teacher" />;
}
