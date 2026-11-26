import Link from "next/link"
import { RegisterForm } from "@/components/auth-forms"
import { Logo } from "@/components/logo"
import { ThemeToggle } from "@/components/theme-toggle"

export const metadata = { title: "Criar conta" }

export default function RegisterPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col px-5 py-8">
      <div className="flex items-center justify-between">
        <Logo />
        <ThemeToggle />
      </div>
      <div className="py-8">
        <h1 className="font-serif text-4xl">Abrir seu consultório</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Você começa no plano Start, com até 10 clientes. <Link href="/entrar" className="text-primary">Já tenho conta</Link>
        </p>
        <div className="mt-6">
          <RegisterForm />
        </div>
      </div>
    </main>
  )
}
