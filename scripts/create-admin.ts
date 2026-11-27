import { hash } from "bcryptjs"
import { PrismaClient } from "@prisma/client"

const email = process.env.SUPERADMIN_EMAIL
const password = process.env.SUPERADMIN_PASSWORD
if (!email || !password) {
  console.error("Defina SUPERADMIN_EMAIL e SUPERADMIN_PASSWORD.")
  process.exit(1)
}

const prisma = new PrismaClient()
const passwordHash = await hash(password, 8)
await prisma.user.upsert({
  where: { email },
  update: { passwordHash, role: "SUPERADMIN", emailVerifiedAt: new Date() },
  create: { email, name: "Admin", passwordHash, role: "SUPERADMIN", emailVerifiedAt: new Date() },
})
console.log(`Superadmin pronto: ${email}`)
await prisma.$disconnect()
