# TI QUEST — Grupo Ramos

RPG de gamificação da equipe de Tecnologia & Inovação. Documento-fonte: [`docs/GDD_PRD.md`](docs/GDD_PRD.md).

> **Estado:** MVP local, **Fases 0 e 1 concluídas** (base do projeto + personagens/classes), com o núcleo de XP auditável (ledger idempotente) já implementado e testado. Dados 100% fictícios; nenhuma API real.

## Rodar

```bash
npm install
npm run dev        # http://localhost:3000
```

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento (porta 3000) |
| `npm test` | Testes unitários + jornada (Vitest + RTL) |
| `npm run build` | Typecheck estrito + build de produção |
| `npm run lint` | ESLint |

Para reiniciar os dados: botão **Resetar demo** na barra lateral (ou apagar a chave `ti-quest:state` do `localStorage`).

## Stack

React 18 · TypeScript (strict) · Vite 6 · Tailwind 3 · Zustand 5 (persist em `localStorage`, versionado) · React Router 6 · lucide-react · Vitest 3.

## Estrutura

```
src/
  domain/        # regras puras, sem React — testáveis e reaproveitáveis no backend futuro
    types.ts         modelo de dados (GDD §14.3)
    classes.ts       4 classes + atributos
    progression.ts   curva de XP, nível, atributos derivados
    ledger.ts        XP Ledger imutável e idempotente
    seed.ts          dados demo fictícios
  store/         # Zustand (estado + persistência + sessão)
  components/    # HUD, layout, primitivas visuais
  pages/         # rotas
docs/
  GDD_PRD.md         documento de produto (fonte)
  DECISIONS.md       decisões técnicas assumidas + pendências
  INTEGRACAO_GRTI.md proposta de integração futura
  assets/            imagens conceituais (referência visual, não telas)
```

## O que funciona hoje

- Seleção de personagem (4 perfis demo) e entrada como **Game Master**.
- Criação de personagem: nome, cargo, título cosmético, avatar original, classe.
- Perfil: classe, nível, barra de XP, atributos, trilha de skills (prévia), histórico de XP.
- Classe travada para o jogador; só o GM reatribui.
- Histórico de XP visível só ao próprio jogador e ao GM.
- Dashboard do jogador (missões ativas) e do GM (party, fila de validação).
- Persistência após recarregar a página; reset da demo.

## Roadmap

| Fase | Escopo | Status |
|---|---|---|
| 0 | Projeto, tema, navegação, seed | ✅ |
| 1 | Personagens e classes | ✅ |
| 2 | Missões, checklist semanal, aprovação GM → ledger | ⏳ (ledger pronto) |
| 3 | PvE tático por turnos | ⏳ |
| 4 | Árvore de skills | ⏳ |
| 5 | PvP local 1x1 | ⏳ |
| 6 | Console GM + relatórios | ⏳ |
| 7 | Hardening + contrato de integração | ⏳ |

## Segurança

MVP sem backend: o `localStorage` **não** é mecanismo de autorização. Os bloqueios de GM são somente de interface. Não há credenciais, tokens ou dados reais no repositório.
