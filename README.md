# MALVEON: rastreamento veicular 4G

[![Build](https://github.com/nicolas-malheiros/rastreador-scooter/actions/workflows/build.yml/badge.svg)](https://github.com/nicolas-malheiros/rastreador-scooter/actions/workflows/build.yml)
[![Lint](https://github.com/nicolas-malheiros/rastreador-scooter/actions/workflows/lint.yml/badge.svg)](https://github.com/nicolas-malheiros/rastreador-scooter/actions/workflows/lint.yml)
![React 19](https://img.shields.io/badge/React-19-61dafb)
![Traccar 6](https://img.shields.io/badge/Traccar-6.x-blue)
![PWA](https://img.shields.io/badge/PWA-instal%C3%A1vel-5a0fc8)
[![Licença Apache 2.0](https://img.shields.io/badge/licen%C3%A7a-Apache%202.0-green)](LICENSE.txt)

> **English summary:** Malveon is a real-world GPS tracking platform I run in production: a 4G
> tracker (GT06 protocol, M2M SIM) reports to a self-hosted [Traccar](https://www.traccar.org)
> server in Docker on Oracle Cloud, fronted by Cloudflare, and users follow their vehicles through
> this installable PWA. It is a customized fork of the Traccar Web app (React 19, Vite, MUI, MapLibre)
> with a dark brand theme, a KPI dashboard, a redesigned mobile experience, and improved geofence and
> trip report screens. The repo also contains the infrastructure as code (local Docker environment,
> deploy/rollback and backup scripts) and the security and SaaS roadmap docs, in Portuguese.

## O que é

A **Malveon** começou como o rastreador da minha scooter e está virando um produto: um serviço de
rastreamento por assinatura, em que o cliente recebe um rastreador 4G e acompanha os veículos dele
em tempo real pelo celular ou computador.

Este repositório é o **front-end** (um fork customizado do [Traccar Web](https://github.com/traccar/traccar-web))
e a **documentação/infra** de como tudo roda em produção.

## Funcionalidades

**Customizadas para a Malveon**

- Identidade visual própria com tema escuro, logo e PWA com nome/ícones da marca
- Dashboard com KPIs em tempo real: total de veículos, online, offline e em movimento
- Lista de veículos redesenhada e painel inferior (bottom sheet) no celular
- Edição de cercas eletrônicas (geofences) mais simples, direto no mapa
- Relatórios de viagens e relatório combinado reformulados
- Cartões de suporte (WhatsApp) e de notificações nas preferências
- Proxy de desenvolvimento configurável por `.env.local` (sem endereço de servidor no código)

**Herdadas do Traccar**

- Mapa ao vivo via WebSocket, histórico e replay de trajetos
- Notificações (cerca, ignição, excesso de velocidade, offline...), comandos para o rastreador
- Multiusuário com permissões de administrador, gerente (revenda) e usuário comum
- Suporte a mais de 200 protocolos de rastreadores

**Em andamento:** área administrativa de clientes e assinaturas, ações rápidas do veículo e melhorias
do PWA no celular. Veja o [roadmap do SaaS](docs/ROADMAP-SAAS.md).

## Screenshots

| Desktop | Celular (PWA) |
|---|---|
| ![Dashboard com mapa e KPIs](docs/screenshots/dashboard.svg) | ![App no celular](docs/screenshots/mobile.svg) |
| ![Relatório de viagens](docs/screenshots/relatorios.svg) | ![Cercas eletrônicas](docs/screenshots/cercas.svg) |

*(Imagens provisórias. Veja [docs/screenshots](docs/screenshots/README.md) para trocá-las.)*

## Arquitetura

```mermaid
flowchart LR
    subgraph Campo
        R["Rastreador 4G<br/>(GT06, chip M2M)"]
    end
    subgraph Usuario["Usuário"]
        P["PWA Malveon<br/>(celular / navegador)"]
    end
    subgraph CF["Cloudflare (plano Free)"]
        DNS["DNS + proxy + TLS<br/>WAF / rate limit"]
    end
    subgraph OCI["Oracle Cloud: VM Ubuntu (Free Tier)"]
        subgraph Docker
            T["Traccar 6<br/>API REST + WebSocket<br/>serve o front em /opt/traccar/web"]
            DB[("Banco<br/>H2 → PostgreSQL")]
        end
        B["backup-db.sh<br/>(cron)"]
    end
    S3[("Backup externo<br/>R2 / B2")]

    R -- "TCP 5023 (GT06)" --> T
    P -- "HTTPS" --> DNS
    DNS -- "Tunnel / HTTPS" --> T
    T --> DB
    B --> DB
    B -. "rclone" .-> S3
    Dev["Dev: npm run build<br/>scripts/deploy.ps1"] -. "scp/ssh: build/ → modern/" .-> T
```

- O rastreador fala o protocolo **GT06** por TCP direto com o Traccar (porta 5023). A porta 5055
  (OsmAnd/HTTP) serve para apps de celular e para simular posições nos testes.
- O Traccar roda em **Docker** e serve este front-end buildado, montado do host (`./modern`).
- A **Cloudflare** cuida de DNS, TLS e proteção na borda. A evolução planejada (Tunnel/Full strict,
  porta web fechada, PostgreSQL) está em [docs/SEGURANCA.md](docs/SEGURANCA.md).

## Stack

| Camada | Tecnologias |
|--------|-------------|
| Front-end | React 19, Vite 8, Material UI 9, Redux Toolkit, React Router 7 |
| Mapas | MapLibre GL, Mapbox GL Draw (cercas), Turf |
| PWA | vite-plugin-pwa (Workbox), manifest e ícones próprios |
| Gráficos e exportação | Recharts, ExcelJS |
| Back-end | Traccar 6 (Java) em Docker |
| Infra | Oracle Cloud Free Tier (Ubuntu), Cloudflare, Docker Compose |
| Rastreador | 4G com protocolo GT06 e chip M2M |
| Qualidade | ESLint + Prettier, GitHub Actions (lint + build), Dependabot |

## Como rodar localmente

Requisitos: Node.js 22+ e Docker. O desenvolvimento usa um **Traccar local**: nada aponta para a
produção.

```powershell
docker compose -f docker/docker-compose.dev.yml up -d
```

```powershell
Copy-Item .env.example .env.local
```

```powershell
npm ci
```

```powershell
npm run dev
```

Abra o endereço mostrado pelo Vite, registre o primeiro usuário (ele vira admin) e simule um
veículo andando:

```powershell
curl.exe "http://localhost:5055/?id=123&lat=-23.55052&lon=-46.63331&speed=15"
```

Guia completo, com simulação de trajetos e solução de problemas:
[docs/DESENVOLVIMENTO.md](docs/DESENVOLVIMENTO.md).

## Deploy

O front é publicado copiando o build para a pasta `modern/` do servidor, que o container do Traccar
serve. O script [`scripts/deploy.ps1`](scripts/deploy.ps1) (Windows, OpenSSH nativo) faz tudo:
build, envio por `scp`, **backup automático** do build anterior (`modern.bak-<data>`) e troca do
conteúdo sem reiniciar o Traccar.

```powershell
$env:MALVEON_SSH_HOST = 'SEU_IP'          # ou um Host do ~/.ssh/config
$env:MALVEON_SSH_KEY  = "$HOME\.ssh\sua_chave"
.\scripts\deploy.ps1
```

```powershell
.\scripts\deploy.ps1 -ListBackups     # lista os backups no servidor
.\scripts\deploy.ps1 -Rollback        # volta para o build anterior
```

Variáveis aceitas: `MALVEON_SSH_HOST`, `MALVEON_SSH_USER` (padrão `ubuntu`), `MALVEON_SSH_KEY`,
`MALVEON_SSH_PORT`, `MALVEON_REMOTE_DIR` (padrão `~/rastreador-scooter`) e `MALVEON_HEALTH_URL`.
Rode `Get-Help .\scripts\deploy.ps1 -Full` para todos os parâmetros.

**Backup do banco:** [`scripts/backup-db.sh`](scripts/backup-db.sh) roda no servidor via cron, faz
uma cópia consistente do banco H2 (com rotação de 7 dias) e pode enviar para um storage externo com
`rclone`. Instruções no cabeçalho do script.

**CI:** cada push/PR na `master` roda lint e build no GitHub Actions; o build fica disponível como
artifact `malveon-web-build`.

## Estrutura do repositório

```text
src/                     código do front-end (React)
public/                  ícones, estilos e assets estáticos
docker/                  Traccar local (dev) e exemplo de compose de produção com PostgreSQL
scripts/deploy.ps1       build + deploy + rollback (Windows)
scripts/backup-db.sh     backup do banco no servidor (cron)
docs/DESENVOLVIMENTO.md  ambiente local e simulação de rastreadores
docs/SEGURANCA.md        checklist de segurança da produção
docs/ROADMAP-SAAS.md     próximos passos para vender como SaaS
```

## Documentação

- [Desenvolvimento local](docs/DESENVOLVIMENTO.md)
- [Segurança da infraestrutura](docs/SEGURANCA.md)
- [Roadmap do SaaS](docs/ROADMAP-SAAS.md)

## Créditos e licença

Este projeto é um **fork do [Traccar Web](https://github.com/traccar/traccar-web)**, criado por
Anton Tananaev e pelos contribuidores do projeto Traccar, e distribuído sob a
**Apache License 2.0**. O texto completo da licença está em [LICENSE.txt](LICENSE.txt) e foi mantido
sem alterações. As modificações feitas para a Malveon (tema, dashboard, telas de cercas e relatórios,
documentação e scripts de infraestrutura) estão identificadas no histórico do git deste repositório
e também são distribuídas sob a Apache 2.0.

"Traccar" é um projeto independente; a Malveon não é afiliada nem endossada por ele. O servidor
usado em produção é o [Traccar](https://github.com/traccar/traccar) oficial, sem modificações.

Customização e infraestrutura da Malveon: [@nicolas-malheiros](https://github.com/nicolas-malheiros).
