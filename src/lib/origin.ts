import { headers } from "next/headers"

export async function requestOrigin() {
  const headerList = await headers()
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host") ?? "127.0.0.1:43123"
  const proto = headerList.get("x-forwarded-proto") ?? "http"
  return `${proto}://${host}`
}
