import { PageHeader } from "@/components/blocks"
import { AvailabilityForm, ExceptionForm } from "@/components/pro-forms"
import { Button } from "@/components/ui/button"
import { prisma } from "@/lib/db"
import { formatMinute } from "@/lib/time"
import { WEEKDAYS } from "@/lib/labels"
import { loadSchedule } from "@/lib/schedule"
import { requireProfessional } from "@/lib/session"
import { addDays, saoPauloDate } from "@/lib/time"
import { deleteException } from "@/server/pro-actions"

export const metadata = { title: "Horários" }

export default async function AvailabilityPage() {
  const { professional } = await requireProfessional()
  const rules = await prisma.availabilityRule.findMany({ where: { professionalId: professional.id } })
  const exceptions = await prisma.availabilityException.findMany({
    where: { professionalId: professional.id },
    orderBy: { date: "asc" },
  })
  const initial: Record<string, { on: boolean; start: string; end: string }> = {}
  for (const day of WEEKDAYS) {
    const periods = rules.filter((rule) => rule.weekday === day.id).sort((a, b) => a.startMinute - b.startMinute)
    periods.slice(0, 2).forEach((period, index) => {
      initial[`${day.id}-${index + 1}`] = {
        on: true,
        start: formatMinute(period.startMinute),
        end: formatMinute(period.endMinute),
      }
    })
  }
  const today = saoPauloDate(new Date())
  const schedule = await loadSchedule(prisma, professional.id, today, addDays(today, 6))
  const open = schedule?.days.reduce((sum, day) => sum + day.times.filter((time) => time.available).length, 0) ?? 0

  return (
    <div>
      <PageHeader
        kicker="Grade"
        title="Horários"
        description={`Sessões de ${professional.sessionMinutes} minutos. Nos próximos 7 dias há ${open} horários livres.`}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <AvailabilityForm initial={initial} sessionMinutes={professional.sessionMinutes} />
        <div className="space-y-4">
          <ExceptionForm />
          <ul className="space-y-2">
            {exceptions.map((item) => (
              <li key={item.id} className="rounded-2xl border border-border bg-card p-3 text-sm">
                <p className="font-medium">{item.date} · {item.kind === "OFF" ? "Folga" : "Bloqueio"}</p>
                <p className="text-muted-foreground">
                  {item.kind === "BLOCK" && item.startMinute != null && item.endMinute != null
                    ? `${formatMinute(item.startMinute)}–${formatMinute(item.endMinute)}`
                    : "Dia inteiro"}
                  {item.note ? ` · ${item.note}` : ""}
                </p>
                <form action={deleteException} className="mt-2">
                  <input type="hidden" name="id" value={item.id} />
                  <Button type="submit" variant="ghost" size="sm">Remover</Button>
                </form>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
