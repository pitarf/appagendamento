import type { Metadata, Viewport } from "next"
import { Plus_Jakarta_Sans } from "next/font/google"
import { connection } from "next/server"
import { Analytics } from "@/components/analytics"
import { AppToaster } from "@/components/toaster"
import { ThemeProvider } from "@/components/theme-provider"
import "./globals.css"

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
})

export const metadata: Metadata = {
  title: { default: "Liora", template: "%s · Liora" },
  description: "Agenda, clientes e Pix para nutricionistas, psicólogos e personal trainers.",
}

export const viewport: Viewport = {
  themeColor: "#F4F8F7",
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await connection()
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className={`${jakarta.variable} font-sans antialiased`}>
        <a
          href="#conteudo"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-3 focus:font-bold focus:text-primary-foreground"
        >
          Ir para o conteúdo
        </a>
        <ThemeProvider>
          <div id="conteudo">{children}</div>
          <Analytics />
          <AppToaster />
        </ThemeProvider>
      </body>
    </html>
  )
}
