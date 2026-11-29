-- ============================================================================
-- GRTI → TI QUEST: outbox (Etapa D). NÃO APLICADO. Aplicar no Supabase do GRTI
-- por quem mantém o GRTI, em PR separado. Versão estendida de docs/INTEGRACAO_GRTI.md §3.1:
-- acrescenta o evento ticket.assigned (o chamado vira monstro no jogo).
--
-- Privacidade: o payload leva só metadados. Por padrão NÃO envia o título do chamado
-- (pode conter nome de pessoa); o jogo usa a categoria. Se a equipe quiser o título,
-- descomente title_short e garanta que títulos não carreguem dados pessoais.
-- ============================================================================
create schema if not exists quest;

create table if not exists quest.outbox (
  id              bigserial primary key,
  event_id        text unique not null,
  event_type      text not null,       -- ticket.assigned | ticket.closed | ticket.reopened | ticket.rework
  organization_id uuid not null,
  user_id         uuid,                -- técnico responsável
  payload         jsonb not null,      -- só metadados, sem PII
  occurred_at     timestamptz not null default now()
);
create index if not exists outbox_org_id on quest.outbox (organization_id, id);

create or replace function quest.ticket_meta(t public.tickets) returns jsonb
language sql stable set search_path = public as $$
  select jsonb_build_object(
    'ticket_id', t.id,
    'type', t.type,
    'priority', t.priority,
    'category_name', (select c.name from categories c where c.id = t.category_id)
    -- , 'title_short', left(t.title, 80)
  )
$$;

create or replace function quest.on_ticket_change() returns trigger
language plpgsql security definer set search_path = public, quest as $$
begin
  -- Atribuído (ou reatribuído) a um técnico, ainda aberto → monstro no jogo
  if new.assigned_to is not null and new.status in ('Aberto', 'Em Andamento')
     and (tg_op = 'INSERT' or old.assigned_to is distinct from new.assigned_to) then
    insert into quest.outbox (event_id, event_type, organization_id, user_id, payload)
    values ('ticket:'||new.id||':assigned:'||new.assigned_to, 'ticket.assigned', new.organization_id, new.assigned_to, quest.ticket_meta(new))
    on conflict (event_id) do nothing;
  end if;
  if tg_op = 'UPDATE' then
    if new.status = 'Fechado' and old.status is distinct from 'Fechado' and new.assigned_to is not null then
      insert into quest.outbox (event_id, event_type, organization_id, user_id, payload)
      select 'ticket:'||new.id||':closed:'||coalesce(new.closed_at, now()), 'ticket.closed', new.organization_id, new.assigned_to,
             quest.ticket_meta(new) || jsonb_build_object(
               'points', coalesce(c.score, case when new.type = 'Projeto' then new.story_points end, 0),
               'csat', (select e.score from evaluations e where e.ticket_id = new.id and e.type = 'satisfaction' limit 1),
               'reworks', (select count(*) from ticket_history h where h.ticket_id = new.id and h.action = 'rework'))
      from (select 1) _ left join categories c on c.id = new.category_id
      on conflict (event_id) do nothing;
    elsif old.status = 'Fechado' and new.status <> 'Fechado' then
      insert into quest.outbox (event_id, event_type, organization_id, user_id, payload)
      values ('ticket:'||new.id||':reopened:'||now(), 'ticket.reopened', new.organization_id, new.assigned_to, quest.ticket_meta(new))
      on conflict (event_id) do nothing;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists quest_ticket_change on public.tickets;
create trigger quest_ticket_change after insert or update of status, assigned_to on public.tickets
for each row execute function quest.on_ticket_change();

-- Leitura incremental com cursor: só service_role (credencial do n8n) chama.
create or replace function quest.pull_events(_org uuid, _after_id bigint, _limit int default 200)
returns setof quest.outbox language sql stable security definer set search_path = quest as $$
  select * from quest.outbox where organization_id = _org and id > _after_id order by id limit least(_limit, 500)
$$;
revoke all on function quest.pull_events(uuid, bigint, int) from public, anon, authenticated;
