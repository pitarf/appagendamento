import { createHmac, timingSafeEqual } from "node:crypto"

export function mercadoPagoManifest(input: { dataId: string; requestId: string; ts: string }) {
  return `id:${input.dataId.toLowerCase()};request-id:${input.requestId};ts:${input.ts};`
}

export function verifyMercadoPagoSignature(input: {
  secret: string
  xSignature: string | null
  xRequestId: string | null
  dataId: string | null
}) {
  if (!input.secret || !input.xSignature || !input.xRequestId || !input.dataId) return false
  const parts = new Map(
    input.xSignature.split(",").map((part) => {
      const [key, ...rest] = part.split("=")
      return [key?.trim() ?? "", rest.join("=").trim()] as const
    }),
  )
  const ts = parts.get("ts")
  const v1 = parts.get("v1")
  if (!ts || !v1) return false
  const expected = createHmac("sha256", input.secret).update(mercadoPagoManifest({ dataId: input.dataId, requestId: input.xRequestId, ts })).digest("hex")
  const left = Buffer.from(expected)
  const right = Buffer.from(v1)
  if (left.length !== right.length) return false
  return timingSafeEqual(left, right)
}
