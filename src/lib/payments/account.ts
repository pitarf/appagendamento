import { createHmac, timingSafeEqual } from "node:crypto"
import type { PrismaClient } from "@prisma/client"
import { decryptNote, encryptNote } from "../crypto"
import { providerName } from "./types"

type Connection = { accessToken: string; refreshToken: string; userId: string; expiresAt: Date }

const MOCK_USER = "mock-user"

export function signOAuthState(professionalId: string) {
  const secret = process.env.AUTH_SECRET ?? "liora-dev"
  const sig = createHmac("sha256", secret).update(professionalId).digest("hex").slice(0, 24)
  return `${sig}.${professionalId}`
}

export function readOAuthState(state: string) {
  const dot = state.indexOf(".")
  if (dot < 1) return null
  const sig = state.slice(0, dot)
  const professionalId = state.slice(dot + 1)
  if (!professionalId) return null
  const secret = process.env.AUTH_SECRET ?? "liora-dev"
  const expected = createHmac("sha256", secret).update(professionalId).digest("hex").slice(0, 24)
  const left = Buffer.from(sig)
  const right = Buffer.from(expected)
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null
  return professionalId
}

export function usesMercadoPago() {
  return providerName() === "mercadopago"
}

export function chargesEnabled(professional: { mpAccessToken: string | null }) {
  if (!usesMercadoPago()) return true
  return Boolean(professional.mpAccessToken)
}

export async function saveMercadoPagoConnection(db: PrismaClient, professionalId: string, connection: Connection) {
  await db.professional.update({
    where: { id: professionalId },
    data: {
      mpUserId: encryptNote(connection.userId),
      mpAccessToken: encryptNote(connection.accessToken),
      mpRefreshToken: encryptNote(connection.refreshToken),
      mpTokenExpiresAt: connection.expiresAt,
    },
  })
}

export async function saveMockConnection(db: PrismaClient, professionalId: string) {
  await saveMercadoPagoConnection(db, professionalId, {
    accessToken: "mock-access",
    refreshToken: "mock-refresh",
    userId: MOCK_USER,
    expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
  })
}

export function connectedUserId(professional: { mpUserId: string | null }) {
  if (!professional.mpUserId) return null
  const value = decryptNote(professional.mpUserId)
  return value || null
}

export async function collectorTokenFor(
  db: PrismaClient,
  professional: { id: string; mpAccessToken: string | null; mpRefreshToken: string | null; mpTokenExpiresAt: Date | null },
) {
  if (!professional.mpAccessToken) return null
  const accessToken = decryptNote(professional.mpAccessToken)
  if (!accessToken || accessToken === "mock-access") return usesMercadoPago() ? null : accessToken
  const expiresAt = professional.mpTokenExpiresAt?.getTime() ?? 0
  if (expiresAt > Date.now() + 5 * 60 * 1000) return accessToken
  const refreshToken = professional.mpRefreshToken ? decryptNote(professional.mpRefreshToken) : ""
  if (!refreshToken) return accessToken
  const refreshed = await refreshMercadoPagoToken(refreshToken)
  await saveMercadoPagoConnection(db, professional.id, refreshed)
  return refreshed.accessToken
}

export async function exchangeMercadoPagoCode(code: string) {
  return requestToken({
    grant_type: "authorization_code",
    code,
    redirect_uri: process.env.MP_OAUTH_REDIRECT_URI ?? "",
  })
}

export async function refreshMercadoPagoToken(refreshToken: string) {
  return requestToken({ grant_type: "refresh_token", refresh_token: refreshToken })
}

async function requestToken(body: Record<string, string>): Promise<Connection> {
  const clientId = process.env.MP_CLIENT_ID
  const clientSecret = process.env.MP_CLIENT_SECRET
  if (!clientId || !clientSecret) throw new Error("Defina MP_CLIENT_ID e MP_CLIENT_SECRET para conectar o Mercado Pago.")
  const response = await fetch("https://api.mercadopago.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, ...body }),
  })
  const data = (await response.json().catch(() => ({}))) as {
    access_token?: string
    refresh_token?: string
    user_id?: number
    expires_in?: number
    message?: string
  }
  if (!response.ok || !data.access_token || !data.refresh_token || data.user_id == null) {
    throw new Error(data.message || "Mercado Pago não devolveu o acesso da conta.")
  }
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    userId: String(data.user_id),
    expiresAt: new Date(Date.now() + (data.expires_in ?? 15_552_000) * 1000),
  }
}
