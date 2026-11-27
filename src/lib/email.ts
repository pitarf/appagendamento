export async function sendTransactionalEmail(input: { to: string; subject: string; text: string; html?: string }) {
  const key = process.env.RESEND_API_KEY
  const from = process.env.EMAIL_FROM || "Liora <onboarding@resend.dev>"
  if (!key) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[email:dev] ${input.to} — ${input.subject}\n${input.text}`)
    }
    return { status: "stubbed" as const }
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [input.to],
      subject: input.subject,
      text: input.text,
      html: input.html ?? `<p>${input.text.replace(/\n/g, "<br>")}</p>`,
    }),
  })
  if (!response.ok) {
    const detail = await response.text()
    throw new Error(detail || "O Resend recusou o envio.")
  }
  return { status: "sent" as const }
}

export function appUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL || "http://127.0.0.1:43123").replace(/\/$/, "")
}
