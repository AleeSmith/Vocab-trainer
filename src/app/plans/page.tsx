"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Page } from "@/app/Report";
import FeedbackButton from "@/components/feedback/FeedbackButton";
import TeacherRequest from "@/components/TeacherRequest";
import { PLANS, yearly } from "./plans";

export default function PlansPage() {
  const [tab, setTab] = useState(0);
  const [annual, setAnnual] = useState(false);
  const amount = (monthly: string) => (annual ? yearly(monthly) : monthly);

  return (
    <Page title="Planlar">
      <p role="note" className="card text-center text-sm">
        Ödəniş hələ aktiv deyil. <strong>Hazırda bütün imkanlar hamı üçün pulsuzdur.</strong>
      </p>
      <div role="group" aria-label="Kimin üçün" className="flex justify-center gap-2">
        {PLANS.map((p, i) => (
          <button key={p.role} type="button" aria-pressed={tab === i} onClick={() => setTab(i)}
            className={`btn ${tab === i ? "" : "btn-secondary"}`}>
            {p.role}
          </button>
        ))}
      </div>
      <div role="group" aria-label="Ödəniş müddəti" className="flex justify-center gap-2">
        {[false, true].map((year) => (
          <button key={String(year)} type="button" aria-pressed={annual === year} onClick={() => setAnnual(year)}
            className={`btn btn-sm ${annual === year ? "" : "btn-secondary"}`}>
            {year ? "İllik · 2 ay hədiyyə" : "Aylıq"}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-5 pt-3 md:grid-cols-3">
        {PLANS[tab].plans.map((plan) => (
          <section key={plan.name} aria-label={plan.name}
            className={`card relative flex flex-col gap-3 ${plan.popular ? "!border-2 !border-blue-600" : ""}`}>
            {plan.popular && (
              <span className="absolute -top-3 left-4 rounded-full bg-blue-600 px-3 py-0.5 text-xs font-bold text-[#fff]">Ən sərfəli</span>
            )}
            <h2 className="text-lg font-bold">{plan.name}</h2>
            {plan.price === null ? (
              <p className="text-2xl font-extrabold">Razılaşma ilə</p>
            ) : (
              <p>
                {plan.launch && (
                  <>
                    <s className="mr-2 text-lg text-neutral-500 tabular-nums"><span className="sr-only">Rəsmi qiymət: </span>{amount(plan.price)} ₼</s>
                    <span className="sr-only">Açılış qiyməti: </span>
                  </>
                )}
                <span className="text-4xl font-extrabold tabular-nums">{amount(plan.launch ?? plan.price)} ₼</span>{" "}
                <span className="text-sm text-neutral-500">{plan.price === "0" ? "həmişəlik" : annual ? "ildə" : "ayda"}</span>
              </p>
            )}
            {plan.launch && <p className="text-xs font-bold text-emerald-600">Açılış qiyməti</p>}
            <ul className="flex-1 space-y-2 text-sm">
              {plan.features.map((f) => (
                <li key={f.text} className="flex gap-2">
                  <span aria-hidden="true" className="text-emerald-600">✓</span>
                  <span>{f.text}{f.soon && <span className="text-neutral-500"> (tezliklə)</span>}</span>
                </li>
              ))}
            </ul>
            {plan.price === null ? (
              <FeedbackButton form="contact" />
            ) : plan.price === "0" && PLANS[tab].role === "Müəllim" ? (
              <TeacherRequest />
            ) : plan.price === "0" ? (
              <Link href="/" className="btn btn-secondary">Pulsuz başla</Link>
            ) : (
              <button type="button" disabled className="btn">Tezliklə</button>
            )}
          </section>
        ))}
      </div>
    </Page>
  );
}
