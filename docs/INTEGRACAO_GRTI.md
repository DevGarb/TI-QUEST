# Integração TI QUEST ↔ GRTI

> Status: **PROPOSTO**. Escrito a partir da leitura do repositório `DevGarb/GRTI` (commit `41173a8`, 19/11/2026). Nada foi alterado no GRTI.

## 1. O que o GRTI já tem (e o TI QUEST não precisa reinventar)

| Capacidade no GRTI | Onde | Uso no TI QUEST |
|---|---|---|
| Supabase Auth + `profiles` + `user_organization_roles` (`admin`, `tecnico`, `desenvolvedor`, `solicitante`, `auditor`, `super_admin`) | `supabase/migrations` | **Login e identidade** (resolve D08). `admin` → Game Master; `tecnico`/`desenvolvedor` → Player |
| Fluxo `Aberto → Em Andamento → Aguardando Aprovação → Aprovado → Fechado`, com reprovação gerando **retrabalho** (`ticket_history.action='rework'`) | `TicketDetailModal.tsx` | **Validação humana já existe**: `Fechado` = atendimento aprovado |
| Pontos por chamado = `categories.score` (folha da árvore Macro/Sistema/Item); projetos usam `story_points` | RPC `get_metas_tecnicos` | **Base do XP** de missões `TICKET`/`PROJECT` (resolve parte de D01) |
| CSAT 1–5 (`evaluations.type='satisfaction'`), tempo de trabalho, preventivas, retrabalho por técnico/mês | RPC `get_metas_tecnicos` | Indicadores de **qualidade** e bônus |
| Fechamento em lote com IA escolhendo a categoria (prévia + aprovação de admin) | edge `close-approved-tickets-ai` | Continua no GRTI; o TI QUEST só consome o resultado |
| POP aprovado vira chamado Fechado e pontuado | commit `41173a8` | Missões de documentação/processo |
| Projetos, sprints, checklists, preventivas, to-dos, metas | `src/hooks/use*` | Fontes futuras de missões (fase 2 da integração) |
| **MVP com premiação em dinheiro** (ouro R$ 500 / prata R$ 300) | `src/lib/mvpAwards.ts`, RPC `compute_mvp_awards` | ⚠️ **Não duplicar.** O TI QUEST fica só com recompensas cosméticas (D06) |

**Conclusão:** o GRTI é a **fonte da verdade operacional**: chamados, validação, pontos e premiação real. O TI QUEST é a **camada de RPG por cima**: personagem, classes, skills, PvE/PvP, PDI e checklist semanal. Ele lê o que o GRTI valida, nunca o contrário.

## 2. Por que NÃO usar os webhooks atuais

O GRTI tem `organization_webhooks` + edge `dispatch-webhook`, mas para gamificação o mecanismo não é confiável:

1. **Disparo pelo navegador** (`dispatchWebhookEvent` em `useWebhooks.ts`, fire-and-forget): se a aba fechar ou a chamada falhar, o evento se perde, sem retry.
2. **Caminhos que não disparam evento**: o fechamento em lote por IA (`close-approved-tickets-ai`), triggers de banco e o POP→chamado atualizam `tickets` direto, sem `ticket_closed`. Justamente os eventos que geram pontos.
3. **Payload com dados pessoais**: descrição do chamado, nome e telefone do solicitante. O TI QUEST não precisa disso.
4. **Autenticação fraca**: o segredo vai em texto puro no header `X-Webhook-Secret`, sem HMAC do corpo.

O `api-gateway` (token `X-API-Token`) também não serve para sincronização incremental: pagina só por `created_at` e não filtra por "alterado desde".

## 3. Arquitetura recomendada: outbox no Postgres + pull pelo n8n

```
┌──────────────── Supabase do GRTI ────────────────┐
│ tickets ──(trigger AFTER UPDATE status)──┐        │
│ ticket_history (rework) ──(trigger)──────┼─► quest.outbox (append-only, sem PII)
│ preventive_maintenance ──(trigger)───────┘        │
│                                                   │
│ RPC quest.pull_events(_after_id, _limit)  ◄───────┼── n8n (VPS) a cada 5 min
└───────────────────────────────────────────────────┘        │ cursor = último id
                                                             ▼
                                         TI QUEST API  POST /events (HMAC)
                                         idempotente por event_id → grantXp()
```

**Por que outbox:** o trigger captura **todos** os caminhos que alteram o chamado (UI, IA, POP, SQL manual), dentro da mesma transação. O consumidor lê com cursor e pode reprocessar sem duplicar, porque o `event_id` é único e o ledger do TI QUEST já é idempotente.

### 3.1 Migração proposta no GRTI (esboço, não aplicada)

```sql
create schema if not exists quest;

create table quest.outbox (
  id           bigserial primary key,
  event_id     text unique not null,          -- ex.: 'ticket:<uuid>:closed:<closed_at>'
  event_type   text not null,                 -- ticket.closed | ticket.reopened | ticket.rework | preventive.done
  organization_id uuid not null,
  user_id      uuid,                          -- técnico (assigned_to / created_by)
  payload      jsonb not null,                -- só metadados, sem PII
  occurred_at  timestamptz not null default now()
);
create index on quest.outbox (organization_id, id);

create or replace function quest.on_ticket_status() returns trigger
language plpgsql security definer set search_path = public, quest as $$
begin
  if new.status = 'Fechado' and old.status is distinct from 'Fechado' and new.assigned_to is not null then
    insert into quest.outbox (event_id, event_type, organization_id, user_id, payload)
    select 'ticket:'||new.id||':closed:'||coalesce(new.closed_at, now()),
           'ticket.closed', new.organization_id, new.assigned_to,
           jsonb_build_object(
             'ticket_id', new.id,
             'type', new.type,
             'priority', new.priority,
             'category_id', new.category_id,
             'category_name', c.name,
             'points', coalesce(c.score, case when new.type = 'Projeto' then new.story_points end, 0),
             'csat', (select e.score from evaluations e where e.ticket_id = new.id and e.type = 'satisfaction' limit 1),
             'reworks', (select count(*) from ticket_history h where h.ticket_id = new.id and h.action = 'rework'),
             'started_at', new.started_at,
             'closed_at', new.closed_at)
    from (select 1) _ left join categories c on c.id = new.category_id
    on conflict (event_id) do nothing;
  elsif old.status = 'Fechado' and new.status <> 'Fechado' then
    insert into quest.outbox (event_id, event_type, organization_id, user_id, payload)
    values ('ticket:'||new.id||':reopened:'||now(), 'ticket.reopened', new.organization_id, new.assigned_to,
            jsonb_build_object('ticket_id', new.id, 'new_status', new.status))
    on conflict (event_id) do nothing;
  end if;
  return new;
end $$;

create trigger quest_ticket_status after update of status on public.tickets
for each row execute function quest.on_ticket_status();

-- Leitura incremental: só service_role (n8n) chama.
create or replace function quest.pull_events(_org uuid, _after_id bigint, _limit int default 200)
returns setof quest.outbox language sql stable security definer set search_path = quest as $$
  select * from quest.outbox where organization_id = _org and id > _after_id order by id limit least(_limit, 500)
$$;
revoke all on function quest.pull_events from public, anon, authenticated;
```

### 3.2 Workflow n8n (VPS)

1. **Cron** a cada 5 min (no horário comercial, se preferir).
2. Lê o `cursor` (Data Store do n8n ou tabela do TI QUEST).
3. `POST {SUPABASE_URL}/rest/v1/rpc/pull_events` com service role (credencial do n8n, nunca no repositório) e header `Content-Profile: quest`.
4. Para cada evento: `POST {TIQUEST_API}/events` com `X-Signature: sha256=HMAC(body)`.
5. Sucesso → avança o cursor. Falha → para no evento e tenta de novo no próximo ciclo (a ordem é preservada).
6. Alerta (WhatsApp/UAZAPI já existe no GRTI) se o cursor ficar parado por mais de 1 h.

## 4. Mapeamento evento → jogo

| Evento | Efeito no TI QUEST | Ledger |
|---|---|---|
| `ticket.closed` | Missão `TICKET` concluída e mob derrotado no histórico. Prioridade `Urgente` vira **Boss** | `grantXp({ sourceType:'QUEST', sourceId:'grti:ticket:<id>', amount: f(points, csat, reworks), approvedBy:'grti' })` |
| `ticket.reopened` | Missão volta a "em revisão" e aparece na fila do GM | Nada automático. O GM decide um `ADJUSTMENT` com justificativa (D15) |
| `ticket.rework` | Indicador de qualidade negativo no relatório do GM, sem punição automática | — |
| `preventive.done` | Missão "Ronda Preventiva" (Fortaleza da Infra) | `sourceId:'grti:preventive:<id>'` |
| POP aprovado | Já chega como `ticket.closed`; categoria → região "Arquivo de Dados"/documentação | idem |

**Fórmula inicial proposta (D01):** `XP = points × 10 × (1 + 0,1 × (csat − 3)) × (reworks > 0 ? 0,8 : 1)`, arredondada e com mínimo de 10. Ajustável sem mudar o contrato.

**Categoria → mob/região:** usar o nível *Macro* da árvore `categories` (ex.: Infraestrutura → Fortaleza da Infra; Hardware/Impressora → Impressora Fantasma; Acesso/AD → Câmara das Identidades; Integrações → Portal das Integrações). A tabela de-para fica configurável no Console GM.

### Decisão de governança (**D21**) — atualizada pela T45

> **Decidido (T45):** o `Fechado` do GRTI não lança XP sozinho; ele **acorda o monstro** do chamado com a pontuação. O XP (10 por ponto) entra no ledger com `approvedBy = 'grti'` quando o técnico derrota o monstro (`claim_ticket_xp`). Sem validação dupla do GM.


O `Fechado` do GRTI já é validação humana: o solicitante aprova com nota e o admin fecha com a categoria. Há duas opções:
- **(a) Recomendado:** o TI QUEST credita XP de chamado **automaticamente** a partir de `ticket.closed`, com `approvedBy = 'grti'` e trilha auditável. O GM só valida o que é exclusivo do TI QUEST: PDI, checklist semanal e missões manuais.
- **(b)** Todo `ticket.closed` entra como "aguardando validação" no TI QUEST. Dá validação dupla e mais trabalho para o gestor.

## 5. Identidade e acesso

- O TI QUEST passa a usar o **mesmo Supabase Auth** do GRTI (login com a conta GRTI). `Character.employeeId = profiles.user_id`.
- O escopo é só a organização T.I (`organization_id` fixo na configuração).
- Tabelas próprias do TI QUEST (personagem, skills, batalhas, checklist, ledger) ficam no schema `quest`, com RLS: jogador lê só o que é seu e admin da org lê tudo (D20).
- Opcional: link "Abrir no TI QUEST" no menu do GRTI (`useMenuAccess`).

## 6. Plano de execução

| Etapa | Onde | Entrega |
|---|---|---|
| I-1 | TI QUEST (Fase 7) | Interface `TicketEventSource` + `MockGrtiSource` que emite eventos no formato da outbox (testável offline) |
| I-2 | GRTI | Migração `quest.outbox` + triggers + `pull_events` (PR separado, revisado por quem mantém o GRTI/Lovable) |
| I-3 | TI QUEST | Backend mínimo (`POST /events`, HMAC, idempotência) ou edge function no mesmo Supabase |
| I-4 | n8n (VPS) | Workflow pull → push com cursor e alerta |
| I-5 | Piloto | Organização T.I, 2 semanas, comparar o XP gerado com `get_metas_tecnicos` do mês (os totais devem bater) |

## 7. Pontos de atenção encontrados no GRTI (fora do escopo do TI QUEST)

Para avaliar à parte, sem bloquear a integração:
- `api_tokens.token` é comparado em texto puro. O ideal é guardar um hash.
- O `api-gateway` aceita POST/PUT genéricos com service role para vários recursos. Vale restringir por recurso e por escopo do token.
- O payload dos webhooks inclui telefone e descrição. Vale oferecer um payload "mínimo" por webhook.
- O segredo do webhook vai em texto puro no header. O ideal é assinar o corpo com HMAC.
