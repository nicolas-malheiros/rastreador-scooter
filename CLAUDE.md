# Malveon Web: instruções para o Claude

Fork do Traccar Web (React + Vite + MUI + MapLibre), servido como PWA pelo Traccar em produção.
Veja `README.md` e `docs/` para arquitetura, deploy e segurança.

## Agentes, sessões e worktrees

- Sempre que disparar sub-agentes, sessões paralelas ou worktrees, dê **obrigatoriamente** um
  nome/título curto e legível que descreva a tarefa de cada um (ex.: "SaaS", "PWA", "Mapa",
  "Scooter", "Infra"). Use esse mesmo nome no título da sessão, no nome do agente e no slug da
  branch/worktree, para que dê para identificar cada um em ferramentas como o Pixel Agents.
- A sessão principal que coordena os agentes se chama "Orquestrador".

## Regras do projeto

- Commits e PRs saem só no perfil do dono: **sem** linhas `Co-Authored-By: Claude` ou
  "Generated with Claude Code".
- Desenvolvimento local usa o Traccar do `docker/docker-compose.dev.yml` (`TRACCAR_URL` no
  `.env.local`). Nunca aponte testes automatizados ou agentes para a produção, não crie/edite
  dados reais e nunca envie comandos (bloqueio etc.) para dispositivos reais.
- Nunca versione o IP real do servidor, o IMEI, telefones pessoais ou senhas.
- Valide mudanças com `npm run lint` (zero warnings) e `npm run build`.
- Textos de UI em pt-BR por chaves `t('...')` em `src/resources/l10n/pt_BR.json`, `pt.json` e `en.json`.
