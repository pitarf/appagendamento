import assert from "node:assert/strict"
import { execSync } from "node:child_process"
import path from "node:path"
import { after, before, describe, test } from "node:test"
import { fileURLToPath } from "node:url"
import { PrismaClient } from "@prisma/client"
import { bookSlot, cancelAppointment, rescheduleAppointment } from "../src/lib/booking"
import { BillingBlockedError, PlanLimitError, SlotTakenError, SlotUnavailableError } from "../src/lib/errors"
import { applyMercadoPagoNotification } from "../src/lib/payments/events"
import { decryptNote, encryptNote } from "../src/lib/crypto"
import { openBalanceCents, splitAmount } from "../src/lib/money"
import { markPaymentPaid } from "../src/lib/payments/confirm"
import { buildSchedule } from "../src/lib/slots"
import { zonedTimeToUtc } from "../src/lib/time"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const databaseUrl = "postgresql://liora:liora@localhost:5432/liora_test"
process.env.DATABASE_URL = databaseUrl
process.env.PAYMENT_PROVIDER = "mock"
process.env.PLATFORM_FEE_PERCENT = "3"
process.env.AUTH_SECRET = "teste"
process.env.NOTIFIER_PROVIDER = "stub"

let db: PrismaClient
const now = new Date("2026-11-01T12:00:00.000Z")

before(async () => {
  execSync(`psql "${databaseUrl}" -c "DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;"`, { stdio: "pipe" })
  execSync("npx prisma migrate deploy", {
    cwd: root,
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: "pipe",
  })
  db = new PrismaClient({ datasources: { db: { url: databaseUrl } } })
  await db.$connect()
})

after(async () => {
  await db?.$disconnect()
})

test("a grade esconde folga e marca horário ocupado", () => {
  const days = buildSchedule({
    rules: [{ weekday: 1, startMinute: 9 * 60, endMinute: 11 * 60 }],
    exceptions: [],
    appointments: [
      {
        id: "a1",
        status: "CONFIRMED",
        startsAt: zonedTimeToUtc("2026-11-30", 9 * 60),
        endsAt: zonedTimeToUtc("2026-11-30", 10 * 60),
      },
    ],
    rangeStart: "2026-11-30",
    rangeEnd: "2026-11-30",
    sessionMinutes: 60,
    now,
  })
  assert.equal(days[0]?.times.length, 2)
  assert.equal(days[0]?.times[0]?.available, false)
  assert.equal(days[0]?.times[1]?.available, true)

  const off = buildSchedule({
    rules: [{ weekday: 1, startMinute: 9 * 60, endMinute: 11 * 60 }],
    exceptions: [{ date: "2026-11-30", kind: "OFF", startMinute: null, endMinute: null }],
    appointments: [],
    rangeStart: "2026-11-30",
    rangeEnd: "2026-11-30",
    sessionMinutes: 60,
    now,
  })
  assert.equal(off[0]?.off, true)
  assert.equal(off[0]?.times.length, 0)
})

test("o split padrão fica em 3%", () => {
  const split = splitAmount(18000, 3)
  assert.equal(split.feeCents, 540)
  assert.equal(split.netCents, 17460)
  const balance = openBalanceCents({
    payments: [{ status: "PENDING", kind: "SESSION", amountCents: 16000 }],
    packages: [{ status: "ACTIVE", monthlyCents: 72000, nextDueAt: new Date("2026-12-20T00:00:00.000Z") }],
    now: new Date("2026-11-26T00:00:00.000Z"),
  })
  assert.equal(balance, 16000)
})

describe("reserva concorrente", { concurrency: false }, () => {
  test("o banco impede duas reservas no mesmo horário e o plano trava o 11º cliente", async () => {
    const user = await db.user.create({
      data: { email: "pro@teste.dev", name: "Profissional Teste", passwordHash: "x", role: "PROFESSIONAL" },
    })
    const professional = await db.professional.create({
      data: {
        userId: user.id,
        slug: "teste",
        profession: "PSYCHOLOGIST",
        professionLabel: "Psicóloga",
        headline: "Teste",
        bio: "",
        city: "São Paulo",
        sessionPriceCents: 18000,
        sessionMinutes: 60,
        plan: "START",
        rules: {
          create: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, startMinute: 8 * 60, endMinute: 18 * 60 })),
        },
      },
    })
    const client = await db.client.create({
      data: { professionalId: professional.id, name: "Cliente Fixo", email: "fixo@teste.dev" },
    })
    const startsAt = zonedTimeToUtc("2026-11-30", 9 * 60)

    const results = await Promise.allSettled([
      bookSlot(db, { professionalId: professional.id, clientId: client.id, startsAt, now }),
      bookSlot(db, { professionalId: professional.id, clientId: client.id, startsAt, now }),
    ])
    const wins = results.filter((result) => result.status === "fulfilled")
    assert.equal(wins.length, 1)
    assert.equal(await db.appointment.count({ where: { activeSlotKey: `${professional.id}:${startsAt.toISOString()}` } }), 1)

    await assert.rejects(
      () => bookSlot(db, { professionalId: professional.id, clientId: client.id, startsAt, now }),
      (error: unknown) => error instanceof SlotTakenError || error instanceof SlotUnavailableError,
    )

    await assert.rejects(() =>
      db.appointment.create({
        data: {
          professionalId: professional.id,
          clientId: client.id,
          startsAt: zonedTimeToUtc("2026-12-01", 8 * 60),
          endsAt: zonedTimeToUtc("2026-12-01", 9 * 60),
          status: "CONFIRMED",
          priceCents: 18000,
          activeSlotKey: `${professional.id}:${startsAt.toISOString()}`,
        },
      }),
    )

    const booked = await db.appointment.findFirstOrThrow({ where: { activeSlotKey: `${professional.id}:${startsAt.toISOString()}` } })
    await cancelAppointment(db, { appointmentId: booked.id, professionalId: professional.id })
    const again = await bookSlot(db, { professionalId: professional.id, clientId: client.id, startsAt, now })
    assert.equal(again.appointment.status, "PENDING_PAYMENT")
    assert.equal(again.payment.feeCents, 540)
    assert.equal(again.payment.netCents, 17460)

    const other = zonedTimeToUtc("2026-11-30", 10 * 60)
    await bookSlot(db, { professionalId: professional.id, clientId: client.id, startsAt: other, now })
    await assert.rejects(
      () => rescheduleAppointment(db, { manageToken: again.appointment.manageToken, startsAt: other, now }),
      (error: unknown) => error instanceof Error,
    )
    const unchanged = await db.appointment.findUniqueOrThrow({ where: { id: again.appointment.id } })
    assert.equal(unchanged.startsAt.toISOString(), startsAt.toISOString())

    await markPaymentPaid(db, again.payment.id, "mock")
    const paid = await db.payment.findUniqueOrThrow({ where: { id: again.payment.id } })
    const confirmed = await db.appointment.findUniqueOrThrow({ where: { id: again.appointment.id } })
    assert.equal(paid.status, "PAID")
    assert.equal(confirmed.status, "CONFIRMED")

    const extraSlots = [
      zonedTimeToUtc("2026-11-30", 8 * 60),
      ...[11, 12, 13, 14, 15, 16, 17].map((hour) => zonedTimeToUtc("2026-11-30", hour * 60)),
      zonedTimeToUtc("2026-12-01", 8 * 60),
    ]
    for (const [index, slot] of extraSlots.entries()) {
      await bookSlot(db, {
        professionalId: professional.id,
        startsAt: slot,
        now,
        client: { name: `Pessoa ${index}`, email: `pessoa${index}@teste.dev`, phone: "11999999999" },
      })
    }
    const total = await db.client.count({ where: { professionalId: professional.id, archived: false } })
    assert.equal(total, 10)
    await assert.rejects(
      () =>
        bookSlot(db, {
          professionalId: professional.id,
          startsAt: zonedTimeToUtc("2026-12-01", 9 * 60),
          now,
          client: { name: "Pessoa Extra", email: "extra@teste.dev", phone: "11999999999" },
        }),
      (error: unknown) => error instanceof PlanLimitError,
    )
    const still = await bookSlot(db, {
      professionalId: professional.id,
      clientId: client.id,
      startsAt: zonedTimeToUtc("2026-12-01", 10 * 60),
      now,
    })
    assert.ok(still.appointment.id)

    await db.professional.update({ where: { id: professional.id }, data: { billingStatus: "PAST_DUE", periodEndsAt: new Date("2020-01-01T00:00:00.000Z") } })
    await assert.rejects(
      () => bookSlot(db, { professionalId: professional.id, clientId: client.id, startsAt: zonedTimeToUtc("2026-12-02", 9 * 60), now }),
      (error: unknown) => error instanceof BillingBlockedError,
    )

    const pending = await db.payment.findFirst({ where: { professionalId: professional.id, status: "PENDING" } })
    assert.ok(pending)
    await db.payment.update({ where: { id: pending.id }, data: { provider: "mercadopago", providerChargeId: "pay_mp_teste" } })
    const first = await applyMercadoPagoNotification(db, { type: "payment", dataId: "pay_mp_teste" }, { loadPayment: async () => ({ status: "approved", externalReference: "pay_mp_teste" }) })
    const second = await applyMercadoPagoNotification(db, { type: "payment", dataId: "pay_mp_teste" }, { loadPayment: async () => ({ status: "approved", externalReference: "pay_mp_teste" }) })
    const confirmedPay = await db.payment.findUniqueOrThrow({ where: { id: pending.id } })
    assert.equal(first.duplicate, undefined)
    assert.equal(second.duplicate, true)
    assert.equal(confirmedPay.status, "PAID")
  })
})

test("anotação privada volta legível só com a chave", () => {
  const secret = encryptNote("não citar a família")
  assert.equal(secret.startsWith("enc:v1:"), true)
  assert.equal(decryptNote(secret), "não citar a família")
  assert.equal(secret.includes("família"), false)
})
