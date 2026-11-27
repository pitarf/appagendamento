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

## Deploy (Vercel + Supabase + Mercado Pago + Resend)

1. Crie um projeto no Supabase e copie a connection string do pooler (com `sslmode=require`).
2. Na Vercel, importe este repositório. O build é `npm run build`. O Prisma gera o client no `postinstall`.
3. Defina as variáveis do `.env.example`. `DEMO_MODE=false`. `DATABASE_URL` aponta para o Supabase. `AUTH_SECRET` e `NOTES_ENCRYPTION_KEY` são novos e longos.
4. No primeiro deploy, rode as migrations contra esse banco: `npx prisma migrate deploy` com a `DATABASE_URL` de produção. Dá para fazer isso uma vez na sua máquina, apontando para o Supabase, ou num job de release.
5. Crie o superadmin: `SUPERADMIN_EMAIL` e `SUPERADMIN_PASSWORD` no ambiente e `npm run admin:create`.
6. No Mercado Pago, siga o checklist abaixo e preencha `MP_ACCESS_TOKEN`, `MP_PUBLIC_KEY`, `MP_CLIENT_ID`, `MP_CLIENT_SECRET`, `MP_WEBHOOK_SECRET` e `MP_OAUTH_REDIRECT_URI`. Cada profissional clica em Conectar Mercado Pago. Sem essa conexão, a página pública não gera cobrança.
7. No Resend, verifique o domínio e preencha `RESEND_API_KEY` e `EMAIL_FROM`. Sem a chave, o e-mail não sai (em produção ele é ignorado; em local o link aparece na tela).
8. Na Vercel, o Cron de `vercel.json` chama `GET/POST /api/cron/reminders` de hora em hora. O `CRON_SECRET` precisa ser o mesmo que a rota espera no header `Authorization: Bearer`.
9. Aponte o domínio. `NEXT_PUBLIC_APP_URL` tem de ser esse endereço, porque o e-mail de confirmação usa essa base.
10. Se for anunciar: `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `NEXT_PUBLIC_GOOGLE_ADS_ID`, `NEXT_PUBLIC_GOOGLE_ADS_LABEL` e `NEXT_PUBLIC_META_PIXEL_ID`. Os eventos são `sign_up`, `start_trial` e `subscribe`.

Enquanto as credenciais do Mercado Pago não existem, deixe `PAYMENT_PROVIDER=mock`. O checkout, o Pix, o cartão de sandbox e a assinatura funcionam sem chamar o Mercado Pago. O botão Conectar Mercado Pago grava uma conexão fictícia. Com `PAYMENT_PROVIDER=mercadopago` e as variáveis `MP_*`, as mesmas telas usam Checkout Pro, OAuth e assinaturas.

## Checklist do que criar

- [ ] Projeto Supabase (ou Neon) e a connection string
- [ ] Projeto Vercel e domínio
- [ ] `AUTH_SECRET` e `NOTES_ENCRYPTION_KEY` novos
- [ ] `DEMO_MODE=false`
- [ ] Conta Mercado Pago, aplicação, credenciais de produção, redirect e webhook (checklist abaixo)
- [ ] Conta Resend e domínio de e-mail verificado
- [ ] Superadmin com senha só sua (`npm run admin:create`)
- [ ] Se houver anúncio: propriedades GA4, Google Ads e Meta Pixel
- [ ] Uma leitura dos termos e da privacidade com o jurídico antes da campanha

## O que a assinatura faz

Start R$ 49, Médio R$ 99, Pro R$ 179, Business R$ 399 por mês. O anual tira 20%. Os preços ficam na tabela `PlanSetting` e podem ser ajustados no banco. O teste dura 14 dias no Médio. Sem pagamento depois disso, a agenda para de aceitar horário novo e os dados continuam.

## Mercado Pago, o que criar

A Liora usa a conta do Rafael para a assinatura do plano (Start, Médio, Pro, Business) e a conta de cada profissional, conectada por OAuth, para o Pix e o cartão do cliente. A sessão é uma order do Checkout Pro (`POST /v1/orders`). A taxa de 1% sai em `marketplace_fee`, calculada no servidor a partir de `PLATFORM_FEE_PERCENT`.

1. Crie a conta do Mercado Pago no nome da Liora e conclua o cadastro.
2. Em Suas integrações, crie uma aplicação com o modelo de marketplace (a aplicação cobra em nome de outros vendedores).
3. Nas credenciais de produção, copie o Access Token para `MP_ACCESS_TOKEN` e a Public Key para `MP_PUBLIC_KEY`.
4. Na mesma aplicação, copie o Client ID e o Client Secret para `MP_CLIENT_ID` e `MP_CLIENT_SECRET`.
5. Em Redirect URI, cadastre exatamente `https://seu-dominio.com.br/api/mercadopago/callback` e coloque o mesmo valor em `MP_OAUTH_REDIRECT_URI`.
6. Em Webhooks, use `https://seu-dominio.com.br/api/webhooks/mercadopago`. Marque os eventos de pagamentos e de assinaturas (preapproval). Copie a assinatura secreta para `MP_WEBHOOK_SECRET`.
7. Defina `PAYMENT_PROVIDER=mercadopago` e faça um novo deploy.
8. Entre na Liora como profissional e clique em Conectar Mercado Pago. Autorize com a conta que vai receber. Sem isso, o cliente não consegue pagar.
9. Para testar sem dinheiro real, use contas de teste do Mercado Pago (vendedor e comprador) nas credenciais de teste da mesma aplicação. O comprador de teste paga um Pix ou um cartão de teste no Checkout Pro. O webhook precisa de uma URL pública.
10. A demonstração local continua com `PAYMENT_PROVIDER=mock` e `DEMO_MODE=true`, sem nenhuma chave.

Variáveis: `PAYMENT_PROVIDER`, `MP_ACCESS_TOKEN`, `MP_PUBLIC_KEY`, `MP_CLIENT_ID`, `MP_CLIENT_SECRET`, `MP_WEBHOOK_SECRET`, `MP_OAUTH_REDIRECT_URI`.
