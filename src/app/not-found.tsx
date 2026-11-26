import Link from "next/link"
import { Logo } from "@/components/logo"

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-6">
      <Logo />
      <h1 className="mt-8 font-serif text-4xl">Essa página não está na agenda.</h1>
      <p className="mt-3 text-muted-foreground">O link pode ter sido cancelado ou digitado com um erro.</p>
      <Link href="/" className="mt-6 text-sm text-primary">
        Voltar ao início
      </Link>
    </main>
  )
}
