/**
 * Grava os clipes brutos da Liora e a comparação de paletas.
 *
 * Pré-requisito: o app em http://127.0.0.1:43123 com DEMO_MODE=true e o seed carregado.
 * Rode com o Playwright e o ffmpeg instalados:
 *   npx playwright install chromium
 *   node scripts/record-demo.mjs
 * ONLY=01-landing.mp4 regrava um clipe. FROM=03-nutricionista-agenda.mp4 pula os anteriores.
 */
import { execSync } from "node:child_process"
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"
import { chromium } from "playwright"

const base = process.env.LIORA_URL || "http://127.0.0.1:43123"
const out = process.env.LIORA_OUT || "/cursor/stores/self/liora-videos"
const raw = path.join(out, "raw")
mkdirSync(raw, { recursive: true })

const cursorScript = () => {
  const paint = () => {
    if (document.getElementById("rec-cursor")) return
    const cursor = document.createElement("div")
    cursor.id = "rec-cursor"
    cursor.innerHTML =
      '<svg width="28" height="28" viewBox="0 0 28 28" fill="none"><path d="M5 3 L22 14 L13 15 L10 24 Z" fill="#1C1406" stroke="#F4F8F7" stroke-width="1.6"/></svg>'
    cursor.style.cssText = "position:fixed;z-index:2147483647;left:0;top:0;width:28px;height:28px;pointer-events:none;transform:translate(-2px,-2px)"
    document.documentElement.appendChild(cursor)
    window.addEventListener("mousemove", (event) => {
      cursor.style.left = `${event.clientX}px`
      cursor.style.top = `${event.clientY}px`
    })
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", paint)
  else paint()
}

const clipsPath = path.join(out, "clips.json")
const clips = existsSync(clipsPath) ? JSON.parse(readFileSync(clipsPath, "utf8")) : []

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function boot(page) {
  await page.evaluate(cursorScript)
  await page.mouse.move(240, 180, { steps: 12 })
}

async function open(page, url) {
  await page.goto(base + url, { waitUntil: "domcontentloaded" })
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {})
  await page.waitForTimeout(500)
  await boot(page)
}

async function hold(page, ms = 1400) {
  await page.waitForTimeout(ms)
}

async function glide(page, x, y) {
  await page.mouse.move(x, y, { steps: 18 })
  await page.waitForTimeout(250)
}

async function glideTo(page, locator) {
  const box = await locator.boundingBox()
  if (!box) return
  await glide(page, box.x + box.width / 2, box.y + Math.min(box.height / 2, 24))
}

async function scrollPage(page) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
  let done = 0
  while (done < height) {
    const step = 90
    await page.mouse.wheel(0, step)
    done += step
    await page.waitForTimeout(45)
  }
  await hold(page, 1200)
}

async function demo(page, name) {
  await open(page, "/entrar")
  const button = page.getByRole("button", { name: new RegExp(name) })
  await button.waitFor()
  await glideTo(page, button)
  await button.click()
  await page.waitForURL(/\/(painel|minha-conta|admin)/)
  await hold(page, 1200)
  await boot(page)
}

async function record({ file, width, height, viewport, profile, shows, run }) {
  const browser = await chromium.launch({ headless: true })
  const frame = viewport ?? { width, height }
  const context = await browser.newContext({
    viewport: frame,
    recordVideo: { dir: raw, size: frame },
    locale: "pt-BR",
    deviceScaleFactor: 1,
  })
  await context.addInitScript(cursorScript)
  const page = await context.newPage()
  await page.emulateMedia({ reducedMotion: "reduce" })
  try {
    await run(page)
    await hold(page, 800)
  } finally {
    const video = page.video()
    await context.close()
    await browser.close()
    const webm = await video.path()
    const target = path.join(out, file)
    const fit = viewport ? `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=0xF4F8F7` : "scale=trunc(iw/2)*2:trunc(ih/2)*2"
    execSync(`ffmpeg -y -i ${JSON.stringify(webm)} -vf ${JSON.stringify(fit)} -c:v libx264 -pix_fmt yuv420p -movflags +faststart ${JSON.stringify(target)}`, { stdio: "ignore" })
    const duration = Number(execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 ${JSON.stringify(target)}`).toString().trim())
    const entry = { file, seconds: Math.round(duration * 10) / 10, shows, profile, path: target }
    const index = clips.findIndex((item) => item.file === file)
    if (index >= 0) clips[index] = entry
    else clips.push(entry)
    console.log("ok", file, duration.toFixed(1) + "s")
  }
}

async function paletteBoard() {
  const browser = await chromium.launch({ headless: true })
  const page = await browser.newPage({ viewport: { width: 1800, height: 980 } })
  await page.setContent(`<!doctype html><meta charset="utf-8"><title>Paletas</title>
  <style>
    body{margin:0;font-family:Arial,sans-serif;background:#eceae4;color:#14211e}
    h1{font-size:28px;margin:28px 32px 8px}
    p.lead{margin:0 32px 20px;color:#3e5c56}
    .row{display:grid;grid-template-columns:1fr 1fr 1fr;gap:18px;padding:0 32px 28px}
    .col{background:#fff;border-radius:20px;overflow:hidden;border:1px solid #ddd}
    .flag{display:inline-block;margin:14px 16px 0;background:#10211e;color:#fff;border-radius:999px;padding:6px 12px;font-size:12px;font-weight:700}
    .muted{margin:8px 16px 12px;font-size:13px;color:#3e5c56}
    .hero{padding:22px;min-height:210px}
    .kicker{font-size:12px;font-weight:700;letter-spacing:.12em}
    h2{font-size:32px;line-height:1.05;margin:8px 0}
    .btn{display:inline-block;margin-top:14px;border-radius:999px;padding:10px 16px;font-weight:700}
    .card{margin:0 16px 16px;border-radius:16px;padding:14px;border:1px solid rgba(0,0,0,.08)}
    .sw{display:flex;gap:8px;padding:0 16px 16px}
    .sw i{width:28px;height:28px;border-radius:8px;display:block}
  </style>
  <h1>Três paletas para a Liora</h1>
  <p class="lead">A primeira está aplicada no produto. As outras duas ficam de reserva se o Rafael quiser trocar.</p>
  <div class="row">
    ${[
      ["Maré", true, "#F4F8F7", "#10211E", "#0F766E", "#F4FFFC", "#E08A12", "#1C1406", "Teal de confiança + âmbar de ação"],
      ["Folha", false, "#F6F7F2", "#1A2416", "#1F7A4D", "#F4FFF8", "#E7A04A", "#1C1406", "Esmeralda + pêssego"],
      ["Íris", false, "#F7F5FB", "#221833", "#6D28D9", "#F8F5FF", "#F4B942", "#1C1406", "Violeta moderno + âmbar"],
    ].map(([name, on, bg, ink, brand, onBrand, cta, onCta, note]) => `
      <section class="col">
        ${on ? '<div class="flag">Aplicada na Liora</div>' : '<div class="flag" style="background:#fff;color:#14211e;border:1px solid #ccc">Reserva</div>'}
        <p class="muted"><b>${name}.</b> ${note}</p>
        <div class="hero" style="background:${bg};color:${ink}">
          <div class="kicker" style="color:${brand}">PARA QUEM CUIDA</div>
          <h2>Sua agenda cheia. O Pix no seu nome.</h2>
          <span class="btn" style="background:${cta};color:${onCta}">Começar teste de 14 dias</span>
        </div>
        <div class="card" style="background:${bg};color:${ink}">
          <div style="font-size:12px;letter-spacing:.12em;font-weight:700;color:${brand}">RECEITA DO MÊS</div>
          <div style="font-size:28px;font-weight:800;margin-top:6px">R$ 360,00</div>
          <div style="margin-top:8px;font-size:13px">Ana Beatriz · em aberto</div>
        </div>
        <div class="sw"><i style="background:${bg};border:1px solid #ccc"></i><i style="background:${brand}"></i><i style="background:${cta}"></i><i style="background:${ink}"></i></div>
      </section>`).join("")}
  </div>`)
  const png = path.join(out, "paleta-opcoes.png")
  await page.screenshot({ path: png })
  copyFileSync(png, "/opt/cursor/artifacts/paleta-opcoes.png")
  await browser.close()
  console.log("ok paleta-opcoes.png")
}

async function landing(page) {
  await open(page, "/")
  await hold(page, 1600)
  for (const name of ["Horário duplicado", "Link só seu", "Abra sua conta", "Preços que cabem numa sessão", "Perguntas frequentes", "Abra a agenda hoje"]) {
    await page.getByRole("heading", { name }).first().scrollIntoViewIfNeeded()
    await hold(page, 1400)
  }
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await hold(page, 1200)
}

async function onboarding(page) {
  await open(page, "/cadastro")
  await hold(page, 1000)
  await page.getByLabel("Nome").fill("Clara Mendes")
  await page.getByLabel("E-mail").fill(`clara.mendes.${Date.now()}@liora.demo`)
  await page.getByLabel("Senha").fill("demo12345")
  await page.getByRole("checkbox").check()
  await hold(page, 800)
  await page.getByRole("button", { name: "Criar consultório" }).click()
  await page.waitForURL("**/comecar**")
  await boot(page)
  await page.getByRole("heading", { name: "Como você atende?" }).waitFor()
  await hold(page, 1200)
  await page.locator("select[name=profession]").selectOption("PSYCHOLOGIST")
  await hold(page, 900)
  await page.getByRole("button", { name: "Continuar" }).click()
  await page.getByRole("heading", { name: "Sua página pública" }).waitFor()
  await hold(page, 800)
  await page.locator("input[type=file]").setInputFiles(path.join(out, "foto-psi.png"))
  await page.locator("input[name=headline]").fill("Psicoterapia para adultos")
  await page.locator("textarea[name=bio]").fill("Atendo adultos que querem um espaço sem pressa para falar do trabalho e da família.")
  await page.locator("input[name=city]").fill("São Paulo")
  await page.locator("input[name=slug]").fill(`clara-mendes-${String(Date.now()).slice(-4)}`)
  await hold(page, 1200)
  await page.getByRole("button", { name: "Continuar" }).click()
  await page.getByRole("heading", { name: "Serviços" }).waitFor()
  await hold(page, 800)
  await page.locator("input[name=serviceName0]").fill("Psicoterapia")
  await page.locator("select[name=serviceMode0]").selectOption("ONLINE")
  await hold(page, 1000)
  await page.getByRole("button", { name: "Continuar" }).click()
  await page.getByRole("heading", { name: "Horários" }).waitFor()
  await hold(page, 1400)
  await page.getByRole("button", { name: "Continuar" }).click()
  const publicar = page.getByRole("button", { name: "Publicar agenda" })
  const regras = page.getByRole("heading", { name: "Regras e recebimento" })
  await Promise.race([page.waitForURL("**/painel**"), regras.waitFor()])
  if (!page.url().includes("/painel") && (await publicar.count())) {
    await hold(page, 1200)
    await publicar.click()
  }
  await page.waitForURL("**/painel**")
  await boot(page)
  await hold(page, 1500)
}

async function nutri(page) {
  await demo(page, "Rafael Costa")
  await open(page, "/disponibilidade")
  await hold(page, 1400)
  await page.mouse.wheel(0, 400)
  await hold(page, 1000)
  await open(page, "/configuracoes")
  await hold(page, 1400)
  await open(page, "/p/rafael-costa")
  await hold(page, 1500)
}

async function bookMobile(page) {
  await open(page, "/p/marina-alves")
  await hold(page, 1400)
  const time = page.locator("button[aria-label]:not([disabled])").filter({ hasText: /^\d{2}:\d{2}$/ }).first()
  await time.waitFor()
  await glideTo(page, time)
  await time.click()
  await hold(page, 800)
  await page.getByLabel("Seu nome").fill("Beatriz Nogueira")
  await page.getByLabel("WhatsApp").fill("11988887777")
  await page.getByLabel("E-mail").fill(`beatriz.${Date.now()}@cliente.demo`)
  await page.getByRole("checkbox").check()
  await hold(page, 800)
  await page.getByRole("button", { name: "Reservar e gerar Pix" }).click()
  await page.waitForURL("**/pagamento/**")
  await boot(page)
  await hold(page, 1200)
  await page.goBack()
  await page.waitForURL("**/p/marina-alves**")
  await boot(page)
  const taken = page.getByRole("button", { name: /0 livres/ }).first()
  await taken.waitFor()
  await glideTo(page, taken)
  await taken.click()
  await hold(page, 1800)
}

async function pix(page) {
  await demo(page, "Marina Alves")
  await open(page, "/clientes")
  await page.getByRole("link", { name: /Ana Beatriz Lima/ }).click()
  await page.waitForURL("**/clientes/**")
  await boot(page)
  const pixLink = page.getByRole("link", { name: "Pix em aberto" }).first()
  await pixLink.waitFor()
  await glideTo(page, pixLink)
  await pixLink.click()
  await page.waitForURL("**/pagamento/**")
  await boot(page)
  await hold(page, 1600)
  const pay = page.getByRole("button", { name: "Confirmar pagamento sandbox" })
  if (await pay.count()) {
    await glideTo(page, pay)
    await pay.click()
    await page.getByRole("heading", { name: "Pagamento confirmado" }).waitFor()
    await hold(page, 1500)
  }
  await page.goBack()
  await hold(page, 600)
  await page.locator("input[name=title]").fill("Acompanhamento mensal")
  await page.locator("input[name=monthly]").fill("720,00")
  await page.locator("input[name=nextDue]").fill("2026-12-20")
  await hold(page, 800)
  await page.getByRole("button", { name: "Criar recorrência" }).click()
  await hold(page, 1800)
}

async function financeiro(page) {
  await demo(page, "Marina Alves")
  await hold(page, 1600)
  await page.mouse.wheel(0, 420)
  await hold(page, 1500)
}

async function ficha(page) {
  await demo(page, "Marina Alves")
  await open(page, "/clientes")
  await page.getByRole("link", { name: /Ana Beatriz Lima/ }).click()
  await page.waitForURL("**/clientes/**")
  await boot(page)
  await page.getByText("não citar a família").waitFor()
  await page.mouse.wheel(0, 280)
  await hold(page, 1800)
}

async function personal(page) {
  await demo(page, "Camila Duarte")
  await open(page, "/agenda?visao=semana")
  await hold(page, 2200)
  await open(page, "/clientes")
  await page.getByRole("link", { name: /Helena Martins/ }).click()
  await page.waitForURL("**/clientes/**")
  await boot(page)
  await page.locator("input[name=title]").fill("Treino do mês")
  await page.locator("input[name=monthly]").fill("480,00")
  await page.locator("input[name=nextDue]").fill("2026-12-20")
  await hold(page, 900)
  await page.getByRole("button", { name: "Criar recorrência" }).click()
  await hold(page, 1800)
}

async function lembretes(page) {
  await demo(page, "Marina Alves")
  await page.getByRole("heading", { name: "Lembretes" }).scrollIntoViewIfNeeded()
  await hold(page, 1800)
}

async function planos(page) {
  await demo(page, "Marina Alves")
  await open(page, "/faturamento")
  await hold(page, 1800)
  await page.mouse.wheel(0, 360)
  await hold(page, 1200)
}

async function tema(page) {
  await demo(page, "Marina Alves")
  const toDark = page.getByRole("button", { name: "Usar tema escuro" })
  await glideTo(page, toDark)
  await toDark.click()
  await hold(page, 1600)
  const toLight = page.getByRole("button", { name: "Usar tema claro" })
  await glideTo(page, toLight)
  await toLight.click()
  await hold(page, 1400)
}

async function verticalPainel(page) {
  await demo(page, "Marina Alves")
  await hold(page, 1600)
  await page.mouse.wheel(0, 240)
  await hold(page, 1000)
}

async function verticalAgenda(page) {
  await open(page, "/p/marina-alves")
  await hold(page, 1200)
  const time = page.locator("button[aria-label]:not([disabled])").filter({ hasText: /^\d{2}:\d{2}$/ }).first()
  await glideTo(page, time)
  await time.click()
  await hold(page, 1400)
}

async function verticalPix(page) {
  await demo(page, "Marina Alves")
  await open(page, "/clientes")
  const card = page.locator("article").filter({ hasText: "Lucas Ferreira" })
  if (await card.count()) {
    await card.getByRole("button", { name: "Ver mais" }).click()
    await page.getByRole("link", { name: "Abrir ficha" }).click()
  } else {
    await page.getByRole("link", { name: /Lucas Ferreira/ }).click()
  }
  await page.waitForURL(/\/clientes\/.+/)
  const pending = page.locator("article").filter({ hasText: "Aguardando Pix" }).first()
  if (await pending.count()) {
    await pending.getByRole("button", { name: "Ver mais" }).click()
    await page.getByRole("link", { name: "Abrir Pix" }).click()
  } else {
    await page.getByRole("link", { name: "Pix em aberto" }).first().click()
  }
  await page.waitForURL("**/pagamento/**")
  await boot(page)
  await hold(page, 1800)
}

const desktop = { width: 1920, height: 1080 }
const story = { width: 1080, height: 1920 }
const phoneFrame = { width: 390, height: 844 }

const jobs = [
  ["01-landing.mp4", desktop, "Nutricionista, psicóloga e personal", "Scroll completo da landing de venda, do hero aos preços e ao FAQ.", landing],
  ["02-onboarding-psicologa.mp4", desktop, "Psicóloga Clara Mendes", "Cadastro e onboarding: profissão, foto, página, serviço online, horários e publicação.", onboarding],
  ["03-nutricionista-agenda.mp4", desktop, "Nutricionista Rafael Costa", "Grade semanal, valor da sessão e a página pública do nutricionista.", nutri],
  ["04-agendamento-mobile.mp4", story, "Cliente da psicóloga Marina Alves", "Reserva pelo link público no celular e o horário ficando ocupado.", bookMobile, phoneFrame],
  ["05-pix-sessao-e-pacote.mp4", desktop, "Psicóloga Marina Alves e a cliente Ana", "Pix da sessão confirmado no sandbox e criação do pacote mensal.", pix],
  ["06-painel-financeiro.mp4", desktop, "Psicóloga Marina Alves", "Receita do mês, clientes em dia e clientes em aberto.", financeiro],
  ["07-ficha-anotacao.mp4", desktop, "Psicóloga Marina Alves", "Ficha da Ana com a anotação privada.", ficha],
  ["08-personal-semana.mp4", desktop, "Personal trainer Camila Duarte", "Semana da agenda e o pacote mensal de uma aluna.", personal],
  ["09-lembretes.mp4", desktop, "Psicóloga Marina Alves", "Lembretes de confirmação 24h e de vencimento.", lembretes],
  ["10-planos-trial.mp4", desktop, "Psicóloga Marina Alves", "Planos, anual com desconto e o teste de 14 dias.", planos],
  ["11-tema-claro-escuro.mp4", desktop, "Psicóloga Marina Alves", "Alternância do tema claro para o escuro e de volta.", tema],
  ["12-reels-painel.mp4", story, "Psicóloga Marina Alves", "Versão vertical curta do painel, para Reels e Story.", verticalPainel, phoneFrame],
  ["12-reels-agendamento.mp4", story, "Cliente da psicóloga Marina Alves", "Versão vertical curta do link público e da escolha de horário.", verticalAgenda, phoneFrame],
  ["12-reels-pix.mp4", story, "Psicóloga Marina Alves", "Versão vertical curta do Pix de uma sessão em aberto.", verticalPix, phoneFrame],
]

writeFileSync(path.join(out, "foto-psi.png"), Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAFAAAABQCAYAAACOEfKtAAAAPElEQVR4nO3BMQEAAADCoPVP7WsIoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAG8uLAAABV0MBwAAAABJRU5ErkJggg==", "base64"))

const from = process.env.FROM || ""
const only = (process.env.ONLY || "").split(",").map((item) => item.trim()).filter(Boolean)
await paletteBoard()
for (const [file, size, profile, shows, run, viewport] of jobs) {
  if (only.length && !only.includes(file)) continue
  if (from && file < from) continue
  try {
    await record({ file, width: size.width, height: size.height, viewport, profile, shows, run })
  } catch (error) {
    console.error("falhou", file, error instanceof Error ? error.message.split("\n")[0] : error)
  }
}
clips.sort((a, b) => a.file.localeCompare(b.file))
writeFileSync(path.join(out, "clips.json"), JSON.stringify(clips, null, 2))

const shot = await chromium.launch({ headless: true })
const still = await shot.newPage({ viewport: { width: 1280, height: 900 } })
await still.emulateMedia({ reducedMotion: "reduce" })
const art = "/opt/cursor/artifacts"
await still.goto(base + "/", { waitUntil: "domcontentloaded" })
await still.evaluate(() => localStorage.setItem("liora-theme", "light"))
await still.reload({ waitUntil: "networkidle" })
await still.waitForTimeout(400)
await still.screenshot({ path: path.join(art, "paleta-landing-claro.png") })
await still.goto(base + "/entrar", { waitUntil: "networkidle" })
await still.getByRole("button", { name: /Marina Alves/ }).click()
await still.waitForURL("**/painel**")
await still.screenshot({ path: path.join(art, "paleta-painel-claro.png") })
await still.getByRole("button", { name: "Usar tema escuro" }).click()
await still.waitForTimeout(400)
await still.screenshot({ path: path.join(art, "paleta-painel-escuro.png") })
const phone = await shot.newPage({ viewport: { width: 390, height: 844 } })
await phone.goto(base + "/p/marina-alves", { waitUntil: "domcontentloaded" })
await phone.screenshot({ path: path.join(art, "paleta-publico-mobile.png") })
await shot.close()
console.log("clips", clips.length)
