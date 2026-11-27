"use client"

import { useState } from "react"
import Link from "next/link"
import { annualTotal } from "@/lib/billing"
import { formatBRL } from "@/lib/format"

export function PricingTable({
  plans,
}: {
  plans: { id: string; name: string; monthlyPriceCents: number; annualDiscountPercent: number; maxClients: number; description: string }[]
}) {
  const [yearly, setYearly] = useState(false)
  return (
    <div>
      <div className="mb-6 inline-flex rounded-full border border-border bg-card p-1 shadow-sm">
        <button type="button" className={`h-11 rounded-full px-4 text-sm font-bold ${yearly ? "" : "bg-primary text-primary-foreground"}`} onClick={() => setYearly(false)}>
          Mensal
        </button>
        <button type="button" className={`h-11 rounded-full px-4 text-sm font-bold ${yearly ? "bg-primary text-primary-foreground" : ""}`} onClick={() => setYearly(true)}>
          Anual · {plans[0]?.annualDiscountPercent ?? 20}% off
        </button>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {plans.map((plan) => {
          const total = yearly ? annualTotal(plan.monthlyPriceCents, plan.annualDiscountPercent) : plan.monthlyPriceCents
          const perMonth = yearly ? Math.round(total / 12) : plan.monthlyPriceCents
          const highlight = plan.id === "MEDIO"
          return (
            <article key={plan.id} className={`flex flex-col rounded-3xl border bg-card p-5 ${highlight ? "border-primary" : "border-border"}`}>
              <h3 className="text-2xl">{plan.name}</h3>
              <p className="mt-3 text-4xl tabular-nums">{formatBRL(perMonth)}<span className="text-base font-semibold text-muted-foreground">/mês</span></p>
              <p className="mt-1 text-sm text-muted-foreground">{yearly ? `${formatBRL(total)} cobrados uma vez por ano` : "Cobrança mês a mês, cancele quando quiser"}</p>
              <p className="mt-4 flex-1 text-sm text-muted-foreground">Até {plan.maxClients} clientes. {plan.description}</p>
              <Link href="/cadastro" className="mt-5 inline-flex h-12 items-center justify-center rounded-full bg-primary px-4 font-bold text-primary-foreground">
                Testar 14 dias
              </Link>
            </article>
          )
        })}
      </div>
    </div>
  )
}
