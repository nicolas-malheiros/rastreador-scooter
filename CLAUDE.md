# Malveon Web: instruções para o Claude

Fork do Traccar Web (React + Vite + MUI + MapLibre), servido como PWA pelo Traccar em produção.
Veja `README.md` e `docs/` para arquitetura, deploy e segurança.

## Agentes, sessões e worktrees

- Sempre que disparar sub-agentes, sessões paralelas ou worktrees, dê **obrigatoriamente** a cada
  um um nome curto de **cargo**, que caiba no balão do Pixel Agents: `dev-front`, `dev-mobile`,
  `dev-back`, `devops`, `testador`, `arquiteto` (se houver dois do mesmo cargo: `dev-front-2`).
- Use exatamente esse nome nos três lugares: **pasta da worktree**, **branch** e **título da sessão**
  (e no `name` do agente). O Pixel Agents mostra o nome da **pasta**, não o título da sessão, então
  nada de hashes ou sufixos aleatórios no nome da pasta.
- Se a ferramenta de criar sessão gerar um sufixo aleatório sozinha, crie a worktree antes, com o
  nome do cargo, e abra o agente dentro dela (sessão apontando para essa pasta, sem pedir worktree
  nova):

  ```powershell
  git worktree add .claude/worktrees/dev-front -b dev-front master
  ```

  Ao terminar e mesclar, remova com `git worktree remove .claude/worktrees/dev-front`.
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
