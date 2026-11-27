import { SignJWT, jwtVerify } from "jose"

export const COOKIE = "liora_session"

export type SessionPayload = {
  uid: string
  role: "PROFESSIONAL" | "CLIENT" | "SUPERADMIN"
  name: string
}

function key() {
  const secret = process.env.AUTH_SECRET
  if (!secret) throw new Error("Defina AUTH_SECRET no ambiente.")
  return new TextEncoder().encode(secret)
}

export function cookieBase() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  }
}

export async function signSession(payload: SessionPayload) {
  return new SignJWT({ role: payload.role, name: payload.name })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.uid)
    .setIssuedAt()
    .setExpirationTime("14d")
    .sign(key())
}

export async function readSession(token: string | undefined | null): Promise<SessionPayload | null> {
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, key())
    const role = payload.role
    const name = payload.name
    if ((role !== "PROFESSIONAL" && role !== "CLIENT" && role !== "SUPERADMIN") || typeof name !== "string" || !payload.sub) return null
    return { uid: payload.sub, role, name }
  } catch {
    return null
  }
}
