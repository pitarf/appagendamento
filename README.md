# Liora

Agenda, clientes e Pix para nutricionistas, psicólogos e personal trainers. A interface está em português do Brasil e os valores em reais.

O profissional publica uma grade semanal, cadastra clientes com anotações privadas e acompanha quem está em dia. O cliente final agenda por um link público, paga um Pix sandbox e pode cancelar ou reagendar pelo mesmo link. Um horário ocupado fica indisponível para todo mundo: a trava é um índice único no banco, não só um filtro na tela.

## Rodar localmente

Requisitos: Node.js 20+.

```bash
cp .env.example .env
npm install
npm run db:setup
npm run dev
```

Abra [http://127.0.0.1:43123](http://127.0.0.1:43123).

`npm run db:setup` cria o SQLite e carrega os dados de exemplo. Rodar de novo apaga e recria esses dados.

Testes:

```bash
npm test
```

## Usuários de demonstração

Com `DEMO_MODE=true`, a tela de entrar mostra um botão por pessoa. Não pede senha. A senha comum, se quiser usar o formulário, é `demo1234`.

| Nome | E-mail | O que abre | Plano |
| --- | --- | --- | --- |
| Marina Alves | marina@liora.demo | Psicóloga · `/p/marina-alves` | Médio (30 clientes) |
| Rafael Costa | rafael@liora.demo | Nutricionista · `/p/rafael-costa` | Start (10/10) |
| Camila Duarte | camila@liora.demo | Personal trainer · `/p/camila-duarte` | Pro (100 clientes) |
| Ana Beatriz Lima | ana@cliente.demo | Cliente da Marina, com Pix em aberto | — |
| João Pedro Nunes | joao@cliente.demo | Cliente do Rafael | — |
| Helena Martins | helena@cliente.demo | Cliente da Camila | — |

O plano do Rafael já está cheio de propósito. Uma pessoa nova na página dele recebe o aviso de limite. O João, que já é cliente, ainda consegue marcar.

## Fluxo para testar

1. Entre como Marina pelo botão de um clique.
2. Em Horários, ajuste um período e salve. A página pública passa a usar a grade nova.
3. Abra `/p/marina-alves` (pode ser uma janela anônima). Reserve um horário livre. O Pix sandbox abre na hora.
4. Volte na página pública: aquele horário aparece riscado, como ocupado.
5. Tente o mesmo horário de novo. A reserva é recusada.
6. Na tela do Pix, use **Confirmar pagamento sandbox**.
7. Entre de novo como Marina. O painel mostra a sessão e a receita do mês; a ficha do cliente mostra se ele está em dia ou em aberto.
8. Entre como Ana para pagar o Pix que já estava em aberto, ou para remarcar pelo link da sessão.

As anotações privadas da Marina ficam só na ficha do cliente. A área da Ana e a página pública não mostram esse texto.

## Variáveis de ambiente

| Variável | Função |
| --- | --- |
| `DATABASE_URL` | Banco. O padrão local é SQLite (`file:./dev.db`). |
| `AUTH_SECRET` | Assina o cookie de sessão. Troque em produção. |
| `DEMO_MODE` | `true` mostra o login de um clique e libera `POST /api/auth/demo`. Use `false` em produção. O servidor precisa reiniciar depois da troca. |
| `PLATFORM_FEE_PERCENT` | Taxa retida em cada Pix de sessão ou pacote. Padrão `3`. |
| `PAYMENT_PROVIDER` | `mock` (padrão) ou `asaas`. |
| `NOTIFIER_PROVIDER` | `stub` registra o lembrete sem enviar. |
| `CRON_SECRET` | Protege `POST /api/cron/reminders`. |
| `ASAAS_API_KEY` | Chave da API Asaas, quando sair do mock. |
| `ASAAS_API_URL` | Sandbox: `https://api-sandbox.asaas.com/v3`. Produção: `https://api.asaas.com/v3`. |
| `ASAAS_WEBHOOK_TOKEN` | Valor esperado no header `asaas-access-token`. |
| `ASAAS_PLATFORM_WALLET_ID` | Carteira da plataforma, se for usar nas contas internas. |
| `EMAIL_API_KEY`, `EMAIL_FROM`, `WHATSAPP_API_KEY`, `WHATSAPP_FROM` | Previstas para o envio real. O stub ainda não lê essas chaves. |

Cada profissional pode gravar o `walletId` da própria carteira Asaas em Configurações. Sem ele, a cobrança é criada, mas o split não tem para onde mandar a parte dele.

## Por que Asaas, e não Mercado Pago

Os dois fazem Pix com split. O Asaas encaixa melhor neste produto:

- O split é um campo da cobrança (`split` com `walletId` e `fixedValue`). A plataforma cria o Pix, a taxa fica na conta dela e o restante é liquidado na carteira do profissional.
- Assinatura mensal também é de primeira classe (`/v3/subscriptions`), que é o formato do pacote recorrente do cliente e da mensalidade do plano.
- O sandbox pede uma API key. Não exige o cadastro de marketplace nem o OAuth de cada profissional, que é o caminho do Mercado Pago com `application_fee`.

A implementação real está em `src/lib/payments/asaas.ts`, atrás da mesma interface do mock (`src/lib/payments/types.ts`). O webhook `POST /api/webhooks/asaas` marca a cobrança como paga nos eventos `PAYMENT_RECEIVED` e `PAYMENT_CONFIRMED`.

## O que impede a reserva dupla

Cada sessão ativa grava `activeSlotKey` = identificador do profissional + início do horário. O campo é único. Cancelar zera a chave, então o horário pode ser usado de novo. A reserva roda numa transação que relê a grade e os horários já tomados; se duas requisições passam juntas, a segunda quebra no índice único. O teste em `tests/booking.test.ts` dispara duas reservas ao mesmo tempo, tenta inserir a chave repetida direto no banco, libera o horário no cancelamento e recusa o 11º cliente do plano Start.

## Lembretes e pacote

Confirmação 24 horas antes e aviso de vencimento ficam na tabela `Reminder`. `POST /api/cron/reminders` com `Authorization: Bearer $CRON_SECRET` dispara os que já venceram. O painel também processa essa fila ao abrir, para o stub aparecer na demonstração. O envio em si passa por `src/lib/notifications`: hoje devolve `stubbed` e não chama WhatsApp nem e-mail.

O pacote mensal chama `createRecurringPix` no mesmo provedor. No mock, isso só guarda o identificador da assinatura.

## Próximos passos

- Trocar o provider do Prisma de `sqlite` para `postgresql` e apontar `DATABASE_URL` para o Supabase (ou outro Postgres). O índice único de `activeSlotKey` continua válido.
- Criar a subconta Asaas de cada profissional, gravar o `walletId` e mudar `PAYMENT_PROVIDER` para `asaas`.
- Apontar o webhook do Asaas para `/api/webhooks/asaas`.
- Implementar um `Notifier` de verdade e agendar o cron.
- Desligar `DEMO_MODE` antes de abrir para clientes reais.
