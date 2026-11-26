import type { Metadata } from "next"
import { Fraunces, Outfit } from "next/font/google"
import { connection } from "next/server"
import { AppToaster } from "@/components/toaster"
import { ThemeProvider } from "@/components/theme-provider"
import "./globals.css"

const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit" })
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces" })

export const metadata: Metadata = {
  title: { default: "Liora", template: "%s · Liora" },
  description: "Agenda, clientes e Pix para nutricionistas, psicólogos e personal trainers.",
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await connection()
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className={`${outfit.variable} ${fraunces.variable} antialiased`}>
        <ThemeProvider>
          {children}
          <AppToaster />
        </ThemeProvider>
      </body>
    </html>
  )
}
