import { hash } from "bcryptjs"
import { encryptNote } from "../src/lib/crypto"
import { PrismaClient } from "@prisma/client"
import { buildSchedule, type ExceptionBlock, type Rule } from "../src/lib/slots"
import { buildMockPixPayload } from "../src/lib/payments/mock"
import { splitAmount } from "../src/lib/money"
import { dispatchDueReminders, scheduleForAppointment, schedulePackageReminder } from "../src/lib/reminders"
import { addDays, saoPauloDate, weekdayOf, zonedTimeToUtc } from "../src/lib/time"

const prisma = new PrismaClient()

function span(weekday: number, start: string, end: string): Rule {
  const [startHour, startMinute] = start.split(":").map(Number)
  const [endHour, endMinute] = end.split(":").map(Number)
  return { weekday, startMinute: startHour * 60 + startMinute, endMinute: endHour * 60 + endMinute }
}

function workDate(rules: Rule[], minOffset: number) {
  const today = saoPauloDate(new Date())
  for (let offset = minOffset; offset < 40; offset += 1) {
    const date = addDays(today, offset)
    if (rules.some((rule) => rule.weekday === weekdayOf(date))) return date
  }
  throw new Error("Nenhum dia de trabalho encontrado.")
}

function pastStart(rules: Rule[], sessionMinutes: number, minBack: number) {
  const today = saoPauloDate(new Date())
  for (let offset = minBack; offset < 40; offset += 1) {
    const date = addDays(today, -offset)
    const rule = rules.find((item) => item.weekday === weekdayOf(date) && item.endMinute - item.startMinute >= sessionMinutes)
    if (!rule) continue
    return zonedTimeToUtc(date, rule.startMinute)
  }
  throw new Error("Nenhum horário passado encontrado.")
}

function futureStarts(rules: Rule[], exceptions: ExceptionBlock[], sessionMinutes: number, count: number) {
  const today = saoPauloDate(new Date())
  return buildSchedule({
    rules,
    exceptions,
    appointments: [],
    rangeStart: today,
    rangeEnd: addDays(today, 21),
    sessionMinutes,
    now: new Date(),
  })
    .flatMap((day) => day.times.filter((time) => time.available).map((time) => time.startsAt))
    .slice(0, count)
}

async function reset() {
  await prisma.authToken.deleteMany()
  await prisma.rateLimit.deleteMany()
  await prisma.planSetting.deleteMany()
  await prisma.reminder.deleteMany()
  await prisma.payment.deleteMany()
  await prisma.appointment.deleteMany()
  await prisma.package.deleteMany()
  await prisma.platformSubscription.deleteMany()
  await prisma.availabilityException.deleteMany()
  await prisma.availabilityRule.deleteMany()
  await prisma.client.deleteMany()
  await prisma.professional.deleteMany()
  await prisma.user.deleteMany()
}

async function main() {
  await reset()
  const passwordHash = await hash("demo1234", 8)
  const periodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)

  const marinaRules = [span(1, "14:00", "18:00"), ...[2, 3, 4].flatMap((day) => [span(day, "09:00", "12:00"), span(day, "14:00", "18:00")]), span(5, "09:00", "12:00")]
  const rafaelRules = [...[1, 2, 3, 4].map((day) => span(day, "08:00", "12:00")), span(5, "08:00", "11:00")]
  const camilaRules = [...[1, 2, 3, 4, 5].flatMap((day) => [span(day, "06:00", "10:00"), span(day, "17:00", "20:00")]), span(6, "07:00", "11:00")]

  const marinaOff = workDate(marinaRules, 4)
  const camilaBlock = workDate(camilaRules.filter((rule) => rule.startMinute >= 17 * 60), 2)

  const marina = await createProfessional({
    passwordHash,
    periodEnd,
    email: "marina@liora.demo",
    name: "Marina Alves",
    slug: "marina-alves",
    profession: "PSYCHOLOGIST",
    professionLabel: "Psicóloga",
    headline: "Psicoterapia para adultos que querem respirar mais fundo.",
    bio: "Atendo adultos que chegaram no limite do piloto automático. O trabalho é de psicoterapia, no seu ritmo, com sessões de 50 minutos. Online ou no consultório da Vila Madalena.",
    registry: "CRP 06/148392",
    city: "São Paulo",
    sessionPriceCents: 18000,
    sessionMinutes: 50,
    plan: "MEDIO",
    accent: "#0f6e62",
    rules: marinaRules,
    exceptions: [{ date: marinaOff, kind: "OFF", note: "Congresso" }],
  })

  const rafael = await createProfessional({
    passwordHash,
    periodEnd,
    email: "rafael@liora.demo",
    name: "Rafael Costa",
    slug: "rafael-costa",
    profession: "NUTRITIONIST",
    professionLabel: "Nutricionista",
    headline: "Plano alimentar que cabe na semana real.",
    bio: "Sem lista de proibições. A primeira sessão é um mapa: o que você come, como vive e o que quer mudar. As seguintes ajustam o plano ao que de fato aconteceu.",
    registry: "CRN-4 18420",
    city: "Belo Horizonte",
    sessionPriceCents: 15000,
    sessionMinutes: 60,
    plan: "START",
    accent: "#b8612f",
    rules: rafaelRules,
    exceptions: [],
  })

  const camila = await createProfessional({
    passwordHash,
    periodEnd,
    email: "camila@liora.demo",
    name: "Camila Duarte",
    slug: "camila-duarte",
    profession: "TRAINER",
    professionLabel: "Personal trainer",
    headline: "Treino de força para quem começa ou retoma.",
    bio: "Aula individual, com atenção a lesão antiga e ao horário que você realmente consegue cumprir. A sessão dura uma hora, no estúdio ou no parque.",
    registry: "CREF 012345-G/PR",
    city: "Curitiba",
    sessionPriceCents: 12000,
    sessionMinutes: 60,
    plan: "PRO",
    accent: "#2f5d50",
    rules: camilaRules,
    exceptions: [{ date: camilaBlock, kind: "BLOCK", startMinute: 18 * 60, endMinute: 19 * 60, note: "Reunião do estúdio" }],
  })

  const anaUser = await prisma.user.create({ data: { email: "ana@cliente.demo", name: "Ana Beatriz Lima", passwordHash, role: "CLIENT", isDemo: true } })
  const joaoUser = await prisma.user.create({ data: { email: "joao@cliente.demo", name: "João Pedro Nunes", passwordHash, role: "CLIENT", isDemo: true } })
  const helenaUser = await prisma.user.create({ data: { email: "helena@cliente.demo", name: "Helena Martins", passwordHash, role: "CLIENT", isDemo: true } })

  const ana = await createClient(marina.id, { userId: anaUser.id, name: "Ana Beatriz Lima", email: "ana@cliente.demo", phone: "11988880001", notes: "Prefere o fim da tarde. Em acompanhamento: ansiedade ligada ao trabalho. Combinado de não citar a família na sessão sem ela trazer o assunto." })
  const lucas = await createClient(marina.id, { name: "Lucas Ferreira", email: "lucas.ferreira@email.demo", phone: "11988880002", priceCents: 16000, notes: "Retornou depois de uma pausa. Pediu para receber o Pix na véspera. Não deixar recado com terceiros." })
  const patricia = await createClient(marina.id, { name: "Patrícia Gomes", email: "patricia.gomes@email.demo", phone: "11988880003", notes: "Sessões quinzenais. Gosta de começar no horário, sem conversa longa antes." })

  const joao = await createClient(rafael.id, { userId: joaoUser.id, name: "João Pedro Nunes", email: "joao@cliente.demo", phone: "11977770001", notes: "Quer reeducação alimentar sem lista de proibições. Treina de manhã e pula o café quando acorda tarde." })
  const beatriz = await createClient(rafael.id, { name: "Beatriz Souza", email: "beatriz.souza@email.demo", phone: "11977770002", priceCents: 20000, notes: "Primeira consulta mais longa. Relatou intolerância à lactose. Confirmar exames na próxima sessão." })
  const fillers = ["Tiago Almeida", "Larissa Pires", "Eduardo Martins", "Sofia Ribeiro", "Bruno Carvalho", "Renata Dias", "Felipe Nogueira", "Clara Mendes"]
  for (const name of fillers) {
    const email = `${name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, ".")}@email.demo`
    await createClient(rafael.id, { name, email, phone: "11977770000", notes: "Cliente de demonstração para ocupar o plano Start." })
  }

  const helena = await createClient(camila.id, { userId: helenaUser.id, name: "Helena Martins", email: "helena@cliente.demo", phone: "11966660001", notes: "Treino funcional. Joelho direito em observação: evitar agachamento profundo nas próximas semanas." })
  const diego = await createClient(camila.id, { name: "Diego Ramos", email: "diego.ramos@email.demo", phone: "11966660002", priceCents: 10000, notes: "Paga por sessão enquanto o pacote de 8 não fecha. Costuma remarcar com pouca antecedência." })
  const fernanda = await createClient(camila.id, { name: "Fernanda Lopes", email: "fernanda.lopes@email.demo", phone: "11966660003", notes: "Prefere 7h. Viaja na última semana do mês." })

  const marinaSlots = futureStarts(marinaRules, [{ date: marinaOff, kind: "OFF", startMinute: null, endMinute: null, note: "Congresso" }], 50, 8)
  const rafaelSlots = futureStarts(rafaelRules, [], 60, 4)
  const camilaSlots = futureStarts(camilaRules, [{ date: camilaBlock, kind: "BLOCK", startMinute: 18 * 60, endMinute: 19 * 60 }], 60, 6)

  await place(marina, ana, pastStart(marinaRules, 50, 3), "COMPLETED")
  await place(marina, ana, marinaSlots[0], "PENDING_PAYMENT")
  await place(marina, lucas, marinaSlots[2], "PENDING_PAYMENT")
  await place(marina, patricia, marinaSlots[6], "CONFIRMED")

  await place(rafael, joao, rafaelSlots[0], "CONFIRMED")
  await place(rafael, beatriz, rafaelSlots[2], "PENDING_PAYMENT")

  await place(camila, fernanda, pastStart(camilaRules, 60, 2), "COMPLETED")
  await place(camila, helena, camilaSlots[0], "CONFIRMED")
  await place(camila, diego, camilaSlots[3], "PENDING_PAYMENT")

  const packageDue = zonedTimeToUtc(addDays(saoPauloDate(new Date()), 12), 9 * 60)
  const monthly = await prisma.package.create({
    data: {
      professionalId: marina.id,
      clientId: ana.id,
      title: "Acompanhamento mensal",
      monthlyCents: 72000,
      sessionsPerMonth: 4,
      status: "ACTIVE",
      nextDueAt: packageDue,
      providerSubscriptionId: "mock_sub_ana",
    },
  })
  await schedulePackageReminder(prisma, {
    packageId: monthly.id,
    nextDueAt: packageDue,
    clientName: ana.name,
    title: monthly.title,
    email: ana.email,
    phone: ana.phone,
  })

  const confirmed = await prisma.appointment.findFirst({
    where: { clientId: patricia.id, status: "CONFIRMED" },
    include: { client: true, professional: { include: { user: true } } },
  })
  if (confirmed) {
    await prisma.reminder.create({
      data: {
        appointmentId: confirmed.id,
        kind: "CONFIRM_24H",
        channel: "EMAIL",
        status: "STUBBED",
        scheduledFor: new Date(Date.now() - 60 * 60 * 1000),
        recipient: confirmed.client.email ?? "patricia.gomes@email.demo",
        preview: "Mensagem simulada: confirmação de sessão enviada pelo stub, sem sair da plataforma.",
      },
    })
  }

  await prisma.planSetting.createMany({
    data: [
      { id: "START", name: "Start", monthlyPriceCents: 4900, annualDiscountPercent: 20, maxClients: 10, description: "Para quem está abrindo a agenda." },
      { id: "MEDIO", name: "Médio", monthlyPriceCents: 9900, annualDiscountPercent: 20, maxClients: 30, description: "Para o consultório que já tem ritmo." },
      { id: "PRO", name: "Pro", monthlyPriceCents: 17900, annualDiscountPercent: 20, maxClients: 100, description: "Para quem atende a semana inteira." },
      { id: "BUSINESS", name: "Business", monthlyPriceCents: 39900, annualDiscountPercent: 20, maxClients: 1000, description: "Para estúdios e equipes." },
    ],
  })
  if (process.env.SUPERADMIN_EMAIL && process.env.SUPERADMIN_PASSWORD) {
    await prisma.user.create({
      data: {
        email: process.env.SUPERADMIN_EMAIL,
        name: "Rafael",
        passwordHash: await hash(process.env.SUPERADMIN_PASSWORD, 8),
        role: "SUPERADMIN",
        emailVerifiedAt: new Date(),
      },
    })
  }
  await dispatchDueReminders(prisma)
  console.log("Seed pronto. Senha dos usuários demo: demo1234")
}

async function createProfessional(input: {
  passwordHash: string
  periodEnd: Date
  email: string
  name: string
  slug: string
  profession: string
  professionLabel: string
  headline: string
  bio: string
  registry: string
  city: string
  sessionPriceCents: number
  sessionMinutes: number
  plan: string
  accent: string
  rules: Rule[]
  exceptions: { date: string; kind: string; note: string; startMinute?: number; endMinute?: number }[]
}) {
  const user = await prisma.user.create({
    data: { email: input.email, name: input.name, passwordHash: input.passwordHash, role: "PROFESSIONAL", isDemo: true },
  })
  return prisma.professional.create({
    data: {
      userId: user.id,
      slug: input.slug,
      profession: input.profession,
      professionLabel: input.professionLabel,
      headline: input.headline,
      bio: input.bio,
      registry: input.registry,
      city: input.city,
      sessionPriceCents: input.sessionPriceCents,
      sessionMinutes: input.sessionMinutes,
      onboardingComplete: true,
      published: true,
      billingStatus: "ACTIVE",
      periodEndsAt: input.periodEnd,
      services: {
        create: [{ name: "Sessão", durationMinutes: input.sessionMinutes, priceCents: input.sessionPriceCents, mode: "IN_PERSON" }],
      },
      plan: input.plan,
      planStatus: "ACTIVE",
      accent: input.accent,
      rules: { create: input.rules },
      exceptions: { create: input.exceptions },
      subscriptions: {
        create: {
          plan: input.plan,
          status: "ACTIVE",
          provider: "mock",
          providerSubscriptionId: `mock_plan_${input.slug}`,
          currentPeriodEnd: input.periodEnd,
        },
      },
    },
  })
}

async function createClient(
  professionalId: string,
  input: { userId?: string; name: string; email: string; phone: string; priceCents?: number; notes: string },
) {
  return prisma.client.create({
    data: {
      professionalId,
      userId: input.userId,
      name: input.name,
      email: input.email,
      phone: input.phone,
      priceCents: input.priceCents,
      privateNotes: encryptNote(input.notes),
    },
  })
}

async function place(
  professional: { id: string; sessionMinutes: number; sessionPriceCents: number },
  client: { id: string; name: string; email: string | null; phone: string | null; priceCents: number | null },
  startsAt: Date,
  status: "PENDING_PAYMENT" | "CONFIRMED" | "COMPLETED",
) {
  const priceCents = client.priceCents ?? professional.sessionPriceCents
  const split = splitAmount(priceCents)
  const appointment = await prisma.appointment.create({
    data: {
      professionalId: professional.id,
      clientId: client.id,
      startsAt,
      endsAt: new Date(startsAt.getTime() + professional.sessionMinutes * 60_000),
      status,
      priceCents,
      activeSlotKey: `${professional.id}:${startsAt.toISOString()}`,
    },
  })
  const providerChargeId = `mock_seed_${appointment.id}`
  await prisma.payment.create({
    data: {
      appointmentId: appointment.id,
      professionalId: professional.id,
      clientId: client.id,
      kind: "SESSION",
      amountCents: priceCents,
      feeCents: split.feeCents,
      netCents: split.netCents,
      status: status === "PENDING_PAYMENT" ? "PENDING" : "PAID",
      provider: "mock",
      providerChargeId,
      pixCopyPaste: status === "PENDING_PAYMENT" ? buildMockPixPayload({ txId: providerChargeId, amountCents: priceCents }) : null,
      paidAt: status === "PENDING_PAYMENT" ? null : new Date(),
    },
  })
  const owner = await prisma.professional.findUnique({ where: { id: professional.id }, include: { user: true } })
  await scheduleForAppointment(prisma, {
    appointmentId: appointment.id,
    status,
    startsAt,
    clientName: client.name,
    professionalName: owner?.user.name ?? "profissional",
    email: client.email,
    phone: client.phone,
  })
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error)
    await prisma.$disconnect()
    process.exit(1)
  })
