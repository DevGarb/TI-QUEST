# Integração com o GRTI — proposta inicial (PROPOSTO)

> Rascunho de arquitetura. Nada aqui está implementado. Depende das respostas às perguntas da seção 5.

## 1. Princípio

O TI QUEST **não lê chamados para dar XP automaticamente**. O GRTI vira uma *fonte de eventos* que **gera ou atualiza missões**; o XP continua dependendo da validação do GM (GDD §4.1). Isso evita gamificar volume em vez de qualidade.

```
GRTI ──(webhook ou polling)──► n8n ──► TI QUEST API ──► PostgreSQL
                                 │         │
                                 │         ├─ quest.upsert (externalRef = id do chamado)
                                 │         └─ quest.status → AWAITING_VALIDATION
                                 └─ normaliza, filtra PII, assina HMAC
                                               │
                                     GM valida no Console ──► grantXp() ──► ledger
```

## 2. Contrato de evento (entrada na API do TI QUEST)

```json
{
  "eventId": "grti_ticket_12345_resolved_v1",
  "eventType": "ticket.resolved",
  "occurredAt": "2026-11-22T12:00:00-03:00",
  "source": "GRTI",
  "data": {
    "externalRef": "GRTI-12345",
    "category": "IMPRESSORA",
    "priority": "MEDIA",
    "assigneeEmployeeId": "emp_felipe",
    "slaMet": true,
    "reopened": false,
    "hasResolutionNotes": true
  }
}
```

- **Idempotência:** `eventId` único → tabela `processed_events`; `Quest.externalRef` único por origem.
- **Sem PII:** o n8n descarta descrição do chamado, nome/telefone do solicitante e anexos. Ficam só a categoria e os metadados de qualidade.
- **Autenticação:** header `X-Signature: sha256=HMAC(body, secret)` e a API valida. O segredo fica no vault do n8n e no `.env` do servidor, **nunca** no repositório.

## 3. Mapeamento evento → jogo

| Evento GRTI | Efeito no TI QUEST |
|---|---|
| `ticket.assigned` | Cria/atualiza a missão `TICKET` (mob conforme a categoria) com status `ASSIGNED` |
| `ticket.resolved` | Status `AWAITING_VALIDATION`; evidência pré-preenchida (SLA, notas de resolução) |
| `ticket.reopened` | Marca para revisão manual do GM (D15); se já houve XP, o GM decide sobre o `ADJUSTMENT` |
| `ticket.priority=CRITICA` | Gera missão `BOSS` |

Categoria → região/mob: `IMPRESSORA→Impressora Fantasma`, `ACESSO/AD→Loop de Autenticação`, `REDE→Latência da Rede`, `INTEGRACAO→API 503`, `ESTOQUE→Divergência do Almoxarifado`.

## 4. Fases

1. **Fase 7 (no MVP):** criar a interface `TicketProvider` e o `MockTicketProvider`, que simula esses eventos localmente.
2. **Backend:** Node (Fastify) + PostgreSQL + endpoint `POST /events` com HMAC e idempotência.
3. **n8n:** workflow `GRTI → normalizar → assinar → POST /events`, com retry e DLQ (tabela de falhas).
4. **Piloto:** 1 categoria de chamado, 1 técnico, 2 semanas; comparar com a validação manual.

## 5. Perguntas para destravar (D04 / D18)

1. O GRTI é próprio ou um produto de mercado? Qual é a stack e o banco?
2. Ele expõe API REST ou webhooks? Se não, é possível ler uma view somente leitura no banco?
3. Quais campos existem: categoria, prioridade, SLA, reabertura, técnico responsável, notas de resolução?
4. Existe um ID de colaborador estável para mapear o técnico ao personagem?
5. Onde o n8n roda hoje (VPS)? Ele alcança a rede do GRTI?
