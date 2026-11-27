"use client"

import { useEffect, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"

export function DetailSheet({
  title,
  summary,
  children,
}: {
  title: string
  summary: ReactNode
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false)
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [open])

  return (
    <>
      <article className="rounded-3xl border border-border bg-card p-4 shadow-sm">
        {summary}
        <button
          type="button"
          className="mt-3 inline-flex h-12 w-full items-center justify-center rounded-full bg-secondary text-sm font-bold text-secondary-foreground"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          Ver mais
        </button>
      </article>
      {open ? createPortal(
        <div className="fixed inset-0 z-[80]">
          <button type="button" className="absolute inset-0 bg-[#10211e]/40" aria-label="Fechar detalhes" onClick={() => setOpen(false)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="absolute inset-x-0 bottom-0 max-h-[min(85dvh,40rem)] overflow-y-auto rounded-t-3xl border border-border bg-card px-4 pt-3 shadow-xl"
            style={{ paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom))" }}
          >
            <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-border" />
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-2xl">{title}</h2>
              <button type="button" className="inline-flex h-11 items-center rounded-full px-3 text-sm font-bold" onClick={() => setOpen(false)}>
                Fechar
              </button>
            </div>
            <div className="mt-4 space-y-3">{children}</div>
          </div>
        </div>,
        document.body,
      ) : null}
    </>
  )
}
