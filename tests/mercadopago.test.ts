import assert from "node:assert/strict"
import { createHmac } from "node:crypto"
import test from "node:test"
import { marketplaceFeeReais, splitAmount } from "../src/lib/money"
import { mercadoPagoManifest, verifyMercadoPagoSignature } from "../src/lib/payments/signature"

test("a taxa de 1% vira marketplace_fee em reais", () => {
  delete process.env.PLATFORM_FEE_PERCENT
  const split = splitAmount(18000)
  assert.equal(split.feeCents, 180)
  assert.equal(split.netCents, 17820)
  assert.equal(marketplaceFeeReais(18000), 1.8)
  assert.equal(marketplaceFeeReais(100), 0.01)
})

test("a assinatura do webhook do Mercado Pago confere o hmac e rejeita o resto", () => {
  const secret = "segredo-do-webhook"
  const dataId = "PAY123"
  const requestId = "req-1"
  const ts = "1700000000"
  const manifest = mercadoPagoManifest({ dataId, requestId, ts })
  const v1 = createHmac("sha256", secret).update(manifest).digest("hex")
  const header = `ts=${ts},v1=${v1}`
  assert.equal(verifyMercadoPagoSignature({ secret, xSignature: header, xRequestId: requestId, dataId }), true)
  assert.equal(verifyMercadoPagoSignature({ secret, xSignature: header, xRequestId: requestId, dataId: "outro" }), false)
  assert.equal(verifyMercadoPagoSignature({ secret: "errado", xSignature: header, xRequestId: requestId, dataId }), false)
  assert.equal(verifyMercadoPagoSignature({ secret, xSignature: null, xRequestId: requestId, dataId }), false)
})
