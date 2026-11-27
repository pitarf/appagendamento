"use client"

import { useActionState, useState } from "react"
import { Alert } from "@/components/blocks"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { finishOnboarding } from "@/server/onboarding-actions"

const steps = ["Profissão", "Página", "Serviços", "Horários", "Regras"]

export function OnboardingWizard({ slug }: { slug: string }) {
  const [step, setStep] = useState(0)
  const [photo, setPhoto] = useState("")
  const [state, action, pending] = useActionState(finishOnboarding, { error: "" })
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="photoUrl" value={photo} />
      <p className="text-sm font-bold text-muted-foreground">Passo {step + 1} de {steps.length} · {steps[step]}</p>
      <section className={step === 0 ? "space-y-3" : "hidden"}>
        <h1 className="text-4xl">Como você atende?</h1>
        <Select name="profession" defaultValue="NUTRITIONIST">
          <option value="NUTRITIONIST">Nutricionista</option>
          <option value="PSYCHOLOGIST">Psicólogo</option>
          <option value="TRAINER">Personal trainer</option>
        </Select>
      </section>
      <section className={step === 1 ? "space-y-3" : "hidden"}>
        <h1 className="text-4xl">Sua página pública</h1>
        <label className="block text-sm font-bold">Foto
          <input className="mt-1 block w-full text-sm" type="file" accept="image/*" onChange={(event) => {
            const file = event.target.files?.[0]
            if (!file) return
            if (file.size > 300_000) {
              setPhoto("")
              return
            }
            const reader = new FileReader()
            reader.onload = () => setPhoto(String(reader.result ?? ""))
            reader.readAsDataURL(file)
          }} />
        </label>
        <Input name="headline" placeholder="Nutrição sem dieta maluca" />
        <Textarea name="bio" required placeholder="Conte em poucas linhas para quem é o seu atendimento e como a sessão funciona." />
        <Input name="city" placeholder="São Paulo" required />
        <Input name="slug" defaultValue={slug} required />
      </section>
      <section className={step === 2 ? "space-y-4" : "hidden"}>
        <h1 className="text-4xl">Serviços</h1>
        {[0, 1].map((index) => (
          <div key={index} className="grid gap-2 rounded-2xl border border-border bg-card p-3 md:grid-cols-4">
            <Input name={`serviceName${index}`} placeholder={index === 0 ? "Consulta" : "Retorno"} defaultValue={index === 0 ? "Consulta" : ""} />
            <Select name={`serviceMinutes${index}`} defaultValue="50">
              {[30, 40, 50, 60, 90].map((minutes) => <option key={minutes} value={minutes}>{minutes} min</option>)}
            </Select>
            <Input name={`servicePrice${index}`} inputMode="decimal" placeholder="180,00" defaultValue={index === 0 ? "180,00" : ""} />
            <Select name={`serviceMode${index}`} defaultValue="IN_PERSON">
              <option value="IN_PERSON">Presencial</option>
              <option value="ONLINE">Online</option>
            </Select>
          </div>
        ))}
      </section>
      <section className={step === 3 ? "space-y-3" : "hidden"}>
        <h1 className="text-4xl">Horários</h1>
        {[1, 2, 3, 4, 5].map((day) => (
          <label key={day} className="grid items-center gap-2 text-sm font-bold sm:grid-cols-[5.5rem_1fr_1fr]">
            <span className="flex min-h-12 items-center gap-3"><input type="checkbox" name={`day${day}`} defaultChecked className="h-6 w-6" /> {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"][day]}</span>
            <Input type="time" name={`start${day}`} defaultValue="09:00" />
            <Input type="time" name={`end${day}`} defaultValue="18:00" />
          </label>
        ))}
      </section>
      <section className={step === 4 ? "space-y-3" : "hidden"}>
        <h1 className="text-4xl">Regras e recebimento</h1>
        <label className="block space-y-1.5 text-sm font-bold">Antecedência mínima (horas)<Input name="minNoticeHours" type="number" inputMode="numeric" min={0} defaultValue={2} /></label>
        <label className="block space-y-1.5 text-sm font-bold">Intervalo entre sessões (minutos)<Input name="bufferMinutes" type="number" inputMode="numeric" min={0} defaultValue={10} /></label>
        <label className="block space-y-1.5 text-sm font-bold">Cancelamento grátis até (horas antes)<Input name="cancelHours" type="number" inputMode="numeric" min={0} defaultValue={12} /></label>
        <Textarea name="cancelPolicy" defaultValue="Cancelamento grátis até 12 horas antes. Depois disso, a sessão pode ser cobrada." />
        <p className="text-sm text-muted-foreground">Depois de publicar, conecte o Mercado Pago em Configurações para o cliente pagar com Pix ou cartão.</p>
      </section>
      {state.error ? <Alert>{state.error}</Alert> : null}
      <div className="fixed inset-x-0 z-40 flex gap-2 border-t border-border bg-background/95 p-3 md:static md:border-0 md:bg-transparent md:p-0" style={{ bottom: "env(safe-area-inset-bottom)" }}>
        {step > 0 ? <Button type="button" variant="outline" onClick={() => setStep((value) => value - 1)}>Voltar</Button> : null}
        {step < steps.length - 1 ? <Button type="button" className="flex-1" onClick={() => setStep((value) => value + 1)}>Continuar</Button> : <Button className="flex-1" disabled={pending}>{pending ? "Salvando…" : "Publicar agenda"}</Button>}
      </div>
    </form>
  )
}
