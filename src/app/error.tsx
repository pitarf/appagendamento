"use client"

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <h1 className="text-4xl">Algo saiu do lugar.</h1>
      <p className="mt-3 text-muted-foreground">Tente de novo. Se continuar, nada do que já estava salvo foi apagado.</p>
      <button className="mt-6 h-11 rounded-full bg-primary px-4 font-bold text-primary-foreground" type="button" onClick={() => reset()}>
        Tentar de novo
      </button>
    </main>
  )
}
