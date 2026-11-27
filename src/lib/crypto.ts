import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto"

const PREFIX = "enc:v1:"

function keyBytes() {
  const raw = process.env.NOTES_ENCRYPTION_KEY
  if (!raw) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("Defina NOTES_ENCRYPTION_KEY com 32 bytes em base64.")
    }
    return createHash("sha256").update("liora-dev-notes").digest()
  }
  const decoded = Buffer.from(raw, "base64")
  if (decoded.length === 32) return decoded
  return createHash("sha256").update(raw).digest()
}

export function encryptNote(plain: string) {
  if (!plain) return ""
  if (plain.startsWith(PREFIX)) return plain
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", keyBytes(), iv)
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()])
  const tag = cipher.getAuthTag()
  return `${PREFIX}${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`
}

export function decryptNote(value: string) {
  if (!value) return ""
  if (!value.startsWith(PREFIX)) return value
  const [ivB64, tagB64, dataB64] = value.slice(PREFIX.length).split(":")
  if (!ivB64 || !tagB64 || !dataB64) return ""
  const decipher = createDecipheriv("aes-256-gcm", keyBytes(), Buffer.from(ivB64, "base64"))
  decipher.setAuthTag(Buffer.from(tagB64, "base64"))
  const plain = Buffer.concat([decipher.update(Buffer.from(dataB64, "base64")), decipher.final()])
  return plain.toString("utf8")
}
