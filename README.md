# Liora

Agenda, clientes e Pix para nutricionistas, psicólogos e personal trainers. A interface está em português do Brasil. O tema claro é o padrão.

O profissional publica serviços e horários, cobra a sessão no Pix (com split) e assina a Liora. O cliente marca pelo link público. Um horário ocupado fica travado no banco.

## Rodar localmente

É preciso Postgres 16 (o mesmo formato do Supabase e do Neon) e Node.js 20+.

```bash
cp .env.example .env
# preencha DATABASE_URL, AUTH_SECRET e NOTES_ENCRYPTION_KEY
npm install
npm run db:setup
npm run dev
```

Abra [http://127.0.0.1:43123](http://127.0.0.1:43123).

`npm run db:setup` aplica as migrations e carrega a demonstração. Rodar o seed de novo apaga esses dados. Não rode o seed em produção.

Testes:

```bash
npm test
```

O teste usa o banco `liora_test` em `localhost`. Ajuste `TEST` no arquivo se o seu Postgres local tiver outro endereço. A variável está no próprio teste: `postgresql://liora:liora@localhost:5432/liora_test`.

## Demonstração local

Com `DEMO_MODE=true` (só fora de produção), a tela de entrar tem login de um clique. A senha comum é `demo1234`.

| Nome | E-mail | Plano |
| --- | --- | --- |
| Marina Alves | marina@liora.demo | Médio |
| Rafael Costa | rafael@liora.demo | Start, no limite de 10 |
| Camila Duarte | camila@liora.demo | Pro |
| Ana Beatriz Lima | ana@cliente.demo | cliente da Marina |
| João Pedro Nunes | joao@cliente.demo | cliente do Rafael |
| Helena Martins | helena@cliente.demo | cliente da Camila |

Superadmin local, se o `.env` tiver as variáveis: `rafael@liora.local` / `liora-admin-local`, em `/admin`. Troque isso antes de qualquer deploy. Em produção, crie o admin com `npm run admin:create` e não use o seed.

## Deploy (Vercel + Supabase + Asaas + Resend)

1. Crie um projeto no Supabase e copie a connection string do pooler (com `sslmode=require`).
2. Na Vercel, importe este repositório. O build é `npm run build`. O Prisma gera o client no `postinstall`.
3. Defina as variáveis do `.env.example`. `DEMO_MODE=false`. `DATABASE_URL` aponta para o Supabase. `AUTH_SECRET` e `NOTES_ENCRYPTION_KEY` são novos e longos.
4. No primeiro deploy, rode as migrations contra esse banco: `npx prisma migrate deploy` com a `DATABASE_URL` de produção. Dá para fazer isso uma vez na sua máquina, apontando para o Supabase, ou num job de release.
5. Crie o superadmin: `SUPERADMIN_EMAIL` e `SUPERADMIN_PASSWORD` no ambiente e `npm run admin:create`.
6. No Asaas (comece pelo sandbox), crie a conta da plataforma, a chave de API e o token do webhook. Aponte o webhook para `https://seu-dominio/api/webhooks/asaas` com o header `asaas-access-token`. Cada profissional cola o `walletId` da própria carteira no onboarding ou em Configurações. Sem carteira, a cobrança existe, mas o split não tem para onde ir.
7. No Resend, verifique o domínio e preencha `RESEND_API_KEY` e `EMAIL_FROM`. Sem a chave, o e-mail não sai (em produção ele é ignorado; em local o link aparece na tela).
8. Na Vercel, o Cron de `vercel.json` chama `GET/POST /api/cron/reminders` de hora em hora. O `CRON_SECRET` precisa ser o mesmo que a rota espera no header `Authorization: Bearer`.
9. Aponte o domínio. `NEXT_PUBLIC_APP_URL` tem de ser esse endereço, porque o e-mail de confirmação usa essa base.
10. Se for anunciar: `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `NEXT_PUBLIC_GOOGLE_ADS_ID`, `NEXT_PUBLIC_GOOGLE_ADS_LABEL` e `NEXT_PUBLIC_META_PIXEL_ID`. Os eventos são `sign_up`, `start_trial` e `subscribe`.

Enquanto `ASAAS_API_KEY` não existe, deixe `PAYMENT_PROVIDER=mock`. O checkout, o Pix e a assinatura funcionam no sandbox da própria Liora. Com a chave e `PAYMENT_PROVIDER=asaas`, as mesmas telas chamam a API.

## Checklist do que criar

- [ ] Projeto Supabase (ou Neon) e a connection string
- [ ] Projeto Vercel e domínio
- [ ] `AUTH_SECRET` e `NOTES_ENCRYPTION_KEY` novos
- [ ] `DEMO_MODE=false`
- [ ] Conta Asaas, API key de sandbox e depois de produção, webhook e `walletId` da plataforma
- [ ] Conta Resend e domínio de e-mail verificado
- [ ] Superadmin com senha só sua (`npm run admin:create`)
- [ ] Se houver anúncio: propriedades GA4, Google Ads e Meta Pixel
- [ ] Uma leitura dos termos e da privacidade com o jurídico antes da campanha

## O que a assinatura faz

Start R$ 49, Médio R$ 99, Pro R$ 179, Business R$ 399 por mês. O anual tira 20%. Os preços ficam na tabela `PlanSetting` e podem ser ajustados no banco. O teste dura 14 dias no Médio. Sem pagamento depois disso, a agenda para de aceitar horário novo e os dados continuam.

## Por que Asaas

O split do Pix e a assinatura mensal são da própria API (`split` com `walletId`, `/v3/subscriptions` em Pix ou cartão). O Mercado Pago exige marketplace e OAuth de cada profissional. O webhook em `/api/webhooks/asaas` confirma sessão, pacote e assinatura.
