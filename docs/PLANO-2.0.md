# Malveon 2.0: auditoria e plano de execução

Autor: `tech-lead` · Data: 03/12/2026 · Base auditada: `master` em `03d18583` (v1.0 + docs)

Objetivo da 2.0: tirar a "cara de Traccar". O app deve parecer um produto de consumo,
no estilo Life360: mapa ocupando a tela, a scooter como um avatar vivo, um bottom sheet com o
essencial e zero jargão para o cliente. O que é técnico (Traccar e SaaS) vai para um
**Modo administrador** separado.

Este documento tem 4 partes: (1) auditoria, (2) visão da 2.0, (3) frentes paralelas com dono de
cada arquivo, (4) roteiro do `testador`. As regras do `CLAUDE.md` valem para todos: **sem push**,
commits começam com `2.0:`, sem linhas de coautoria, só o Traccar local.

---

## 1. Auditoria (navegador, 375×812 e 1280×800)

Ambiente: `http://localhost:3000` + Traccar local (8083), admin de teste e o cliente fictício
"Cliente Ativo" (credenciais em `scripts/seed-dev.ps1`).

### 1.1 Os 5 maiores problemas

1. **A tela principal é um painel de frota, não um app de scooter.** No desktop ficam 4 KPIs
   (Total/Online/Offline/Em movimento), uma lista enorme quase vazia e 7 botões de mapa empilhados
   (camadas, zoom, bússola, localização desativada, busca de endereço, régua, sino). No celular a
   lista cobre 40% do mapa e esconde o próprio marcador. No header ficam "+" (cadastrar
   dispositivo) e o botão de tema. (`src/main/MainPage.jsx`, `MainToolbar.jsx`, `DashboardKpi.jsx`,
   `MainMap.jsx`, `src/map/control/*`)
2. **O status é contraditório e técnico.** A mesma scooter aparece como marcador cinza, "Ligado"
   na lista, "Desconhecido" no painel, com "Velocidade 41 km/h" e "Ignição Ligada" de uma posição
   de 30 minutos atrás. Existem 4 fontes de cor/status diferentes: `formatter.getStatusColor`,
   `vehicle/vehicleUtils.statusColors`, `DashboardKpi` e `VehicleStats` (todas com `#10b981` fixo).
   O endereço fica atrás de um link "Mostrar Endereço". Não há "parada há 12 min" nem
   "sem sinal desde 14:02".
3. **Navegação e conteúdo de Traccar cru.** Abas "Histórico & Rotas" (13 relatórios: Combinado,
   Logs, Auditoria, Estatísticas, Posições com Latitude/Longitude...), "Configurações" com 15 itens
   (Atributos Calculados, Calendários, Comandos Salvos, Servidor...) e "Conta" que abre um menu e
   depois um formulário Traccar ("Necessário", "Formato de coordenadas", "Altitude Unidade",
   "Camada POI", "Atributos"). O cliente comum acessa `/settings/preferences` pela URL e vê Token,
   versão do servidor e "Agrupamento de marcadores".
4. **Identidade visual fraca e inconsistente.** O login diz "ENTERPRISE SAAS", o logo lê como
   "M ALVEON", há ícone de QR code e seletor de 50 idiomas. O login é escuro, o app do admin
   abre claro e o Loader de carregamento é escuro (flash). Botões em CAIXA ALTA (padrão MUI), ícones
   Material padrão, tema montado só em `palette.js` (sem raios, sombras ou tipografia próprios).
5. **Estados vazios, rolagem horizontal e erros de layout.** O cliente sem scooter vê um mapa-múndi
   preto, KPIs zerados e um painel vazio, sem nenhuma mensagem. A tabela de Notificações vazia não
   tem empty state e rola na horizontal. O relatório de posições tem 602px num viewport de 375px.
   O menu lateral de relatórios no celular abre **cortado à esquerda** ("ombinado", "entral de
   Alertas"). No desktop, selecionar a scooter abre um card flutuando no meio do mapa e **também**
   expande a linha da lista com outros botões (duplicado).

### 1.2 Lista completa de achados

Legenda de prioridade: **A** = bloqueia a sensação de produto; **B** = importante; **C** = polimento.

| # | Pri | Onde | Achado | Arquivo(s) |
|---|-----|------|--------|-----------|
| 1 | A | Mapa (todos) | Abre no mapa-múndi; só centraliza depois de abrir a lista. Marcador pequeno e cinza, ícone Material genérico, rótulo de texto solto acima | `map/main/MapDefaultCamera.js`, `map/MapPositionMarkers.jsx`, `map/core/preloadImages.js` |
| 2 | A | Mapa | 7 controles empilhados; régua, busca de endereço e sino são ferramentas de operador | `main/MainMap.jsx`, `map/control/*`, `map/MapCurrentLocation.js` |
| 3 | A | Mapa (desktop) | KPIs de frota no canto superior direito | `main/DashboardKpi.jsx` |
| 4 | A | Lista (celular) | Painel fixo de 40% da altura, quase vazio, cobre o marcador; botão de lista com ícone "Dns" | `main/MainPage.jsx`, `main/MainToolbar.jsx` |
| 5 | A | Header | "+" (novo dispositivo) e alternância de tema na tela principal | `main/MainToolbar.jsx` |
| 6 | A | Painel scooter | Status "Desconhecido" com velocidade/ignição de posição antiga; "Ligado" na lista com marcador cinza | `main/vehicle/vehicleUtils.js`, `main/DeviceRow.jsx`, `common/util/formatter.js` |
| 7 | A | Painel scooter | Endereço escondido atrás de "Mostrar Endereço" | `main/VehicleSheet.jsx`, `common/components/AddressValue.jsx` |
| 8 | A | Painel scooter (desktop) | Card flutuando no centro do mapa + linha da lista expandida com "Histórico / Zonas Seguras" (duplicado); o mapa não centraliza na scooter | `main/VehicleSheet.jsx`, `main/DeviceRow.jsx`, `map/main/MapSelectedDevice.js` |
| 9 | A | Painel scooter | Sheet só tem 2 estados (fechado/expandido), não arrasta de verdade, cobre o marcador; mapa não ganha padding inferior | `main/VehicleSheet.jsx`, `map/MapPadding.js` |
| 10 | A | Navegação | Abas "Histórico & Rotas" e "Configurações"; "Conta" abre um menu (Conta/Sair) em vez de uma tela; a aba Conta não fica marcada em `/settings/user/:id` | `common/components/BottomMenu.jsx`, `App.jsx` |
| 11 | A | Configurações | 15 itens misturando usuário, Traccar e SaaS; "Clientes & Assinaturas" é o 12º item | `settings/components/SettingsMenu.jsx` |
| 12 | A | Conta | Formulário Traccar cru (Necessário, Atributos, Formato de coordenadas, Camada POI, Limite de usuários) | `settings/UserPage.jsx` |
| 13 | A | Cliente | Sem scooter: mapa preto, KPIs 0, painel vazio, nenhuma orientação | `main/MainPage.jsx` |
| 14 | A | Cliente | Acessa `/settings/preferences` pela URL (Token, versão do servidor, "Gestão de Frota") | `Navigation.jsx`, `settings/PreferencesPage.jsx` |
| 15 | A | Login | "ENTERPRISE SAAS", logo "M" + "ALVEON", QR code, seletor de idioma, sem "Esqueci minha senha" visível, painel verde vazio no desktop | `login/LoginPage.jsx`, `login/LoginLayout.jsx`, `login/LogoImage.jsx` |
| 16 | B | Login | Sair e entrar com outra conta: `POST /api/session` responde 200, mas a tela fica parada em `/login` até recarregar | `login/LoginPage.jsx` (`postLogin`), `common/components/BottomMenu.jsx` (`handleLogout`) |
| 17 | B | Histórico | "Replay" em inglês; mapa bege por ~3s antes dos tiles; card do player cobre os controles do mapa; sem lista de viagens do dia | `other/ReplayPage.jsx` |
| 18 | B | Relatórios | Campo do dispositivo rotulado "Gestão de Frota" (chave `deviceTitle`); botões MOSTRAR/EXPORTAR; resultado vazio sem mensagem; "Mostrar" desabilitado sem explicação para o cliente | `reports/components/ReportFilter.jsx`, `resources/l10n/pt_BR.json` |
| 19 | B | Relatórios (celular) | Drawer de menu cortado à esquerda | `common/components/PageLayout.jsx` |
| 20 | B | Relatórios/Notificações | Tabelas rolando na horizontal (602/375 px), sem empty state | `reports/PositionsReportPage.jsx`, `settings/NotificationsPage.jsx` |
| 21 | B | Notificações | Formulário cru ("Tipo", "Canais", "Canais de teste", "Todos os dispositivos", "Calendário") | `settings/NotificationPage.jsx` |
| 22 | B | Cercas | Três nomes para a mesma coisa: "Zonas Seguras", "Criar cerca", "Cercas"; mapa bege no mundo inteiro ao abrir | `other/GeofencesPage.jsx`, l10n |
| 23 | B | Alertas | "Central de Alertas" vazia, sem mensagem; aberta por um sino no mapa | `main/EventsDrawer.jsx`, `map/control/MapNotification.jsx` |
| 24 | B | Admin | Título quebra em 2 linhas ("Configurações / Clientes & Assinaturas"); "Basico" sem acento; "Vence em 5 dia(s)"; chips de filtro rolando na horizontal | `admin/ClientsPage.jsx`, `admin/plans.js` |
| 25 | B | Settings (desktop) | Sem navegação global (só a seta de voltar); drawer de 16 itens | `common/components/PageLayout.jsx` |
| 26 | B | Números | "0.5 km" (ponto em vez de vírgula), "0 h 0 m" | `main/vehicle/TodaySummary.jsx`, `common/util/formatter.js` |
| 27 | B | Tema | Login escuro, app claro (admin), Loader sempre escuro, troca de tema no header do mapa | `AppThemeProvider.jsx`, `common/components/Loader.jsx` |
| 28 | C | Painel scooter | "Histórico de hoje" desalinhado (ícone mais alto que os vizinhos) | `main/vehicle/VehicleActions.jsx` |
| 29 | C | Painel scooter | "Bloqueio remoto não disponível para este rastreador" em destaque, antes das ações | `main/vehicle/VehicleActions.jsx` |
| 30 | C | Mapa | Rótulos em inglês ("North Atlantic Ocean", "United Kingdom") | `map/core/useMapStyles.js` |
| 31 | C | Console | `A props object containing a "key" prop is being spread into JSX` (Chip em Autocomplete) e `React does not recognize the justifyContent prop` | `reports/components/ReportFilter.jsx` / `settings/PreferencesPage.jsx` (localizar) |
| 32 | C | Console | 3 avisos do estilo OpenFreeMap (`highway-shield... Expected number, found null`); `GET /api/session` 404 em toda carga deslogada (esperado, mas polui) | `map/core/useMapStyles.js`, `App.jsx` |
| 33 | C | Rede | `/api/devices` buscado 2 vezes no login | `CachingController.js` / `SocketController.jsx` |
| 34 | C | Dados de teste | "Cliente Vencido" aparece Ativo, vencendo em 03/01/2027 (alguém renovou no Traccar local). Rodar o seed de novo antes dos testes | `scripts/seed-dev.ps1` |

Observação de ambiente: as worktrees não têm `node_modules` nem `.env.local`. Veja a seção 3.1.

---

## 2. Visão da 2.0 (o que vamos construir)

### 2.1 Princípios

- **Uma tela, um assunto.** O mapa é a casa. Todo o resto é uma aba ou uma folha por cima dele.
- **Linguagem de pessoa, não de rastreador.** "Parada há 12 min na Rua XV", "Em movimento ·
  23 km/h", "Sem sinal desde 14:02". Nunca "Desconhecido", "Hora GPS", "Atributos", "Dispositivo".
- **Um lugar para cada token.** Cores, raios, sombras, espaçamento, tipografia e cores de status
  vêm de um só arquivo. Nenhum `#10b981` solto em componente.
- **Mobile-first, sem rolagem horizontal**, alvos de toque ≥ 44px, `safe-area` respeitada.
- **O que é de admin some para o cliente.** Rotas técnicas são protegidas, não só escondidas do menu.

### 2.2 Navegação

| Celular (barra inferior) | Desktop (trilho lateral de 72px) | Conteúdo |
|---|---|---|
| **Mapa** | Mapa | Mapa + marcadores + bottom sheet/painel da scooter |
| **Histórico** | Histórico | Dia (Hoje/Ontem/calendário), resumo, linha do tempo de viagens e paradas, replay |
| **Alertas** (badge) | Alertas | Feed de eventos com ícones amigáveis + "Lugares" (cercas) + interruptores de alerta |
| **Conta** | Conta | Perfil, senha, aparência, notificações no celular, assinatura, suporte, Sair |
| — | Escudo "Admin" (só admin/manager) | Entrada do **Modo administrador** (também acessível por um item em Conta) |

O **Modo administrador** (`/admin`) é um hub com cartões: Clientes & Assinaturas (com os KPIs
que hoje estão no mapa), Dispositivos, Usuários, Relatórios avançados (os 13 relatórios do Traccar),
Configurações avançadas (o `SettingsMenu` atual) e Servidor. Visual limpo, mas pode ser denso:
é ferramenta de trabalho. Tem um botão claro "Voltar ao app".

### 2.3 Mapa e marcadores

- Mapa em 100% da tela (por trás da barra/sheet), sem KPIs, sem lista fixa.
- Marcador = **avatar circular** (52px, ícone de scooter ou foto/inicial), borda branca, sombra
  suave e **anel de status**: verde em movimento (com pulso animado), azul/teal parada, cinza
  "sem sinal" (offline), âmbar "aguardando primeiro sinal". Seta de direção pequena só em movimento.
  Selecionado = maior + anel mais grosso. Nome numa "pílula" abaixo, só quando há mais de 1 scooter.
- Câmera: ao abrir, enquadra as scooters do usuário (nunca o mapa-múndi). Selecionar = voo suave
  até a scooter, com padding inferior igual à altura atual do sheet.
- Controles: só 2 botões flutuantes redondos ("centralizar na scooter" e "minha localização") e
  um botão "camadas" discreto. Régua, busca e sino saem da tela do cliente (admin pode manter).
- Várias scooters: fileira de avatares no topo (estilo "círculo" do Life360) em vez da lista.
  Uma scooter: já vem selecionada, sheet em meia altura.

### 2.4 Bottom sheet (celular) e painel lateral (desktop)

Três alturas: **recolhida** (~132px), **meia** (~48% da tela), **cheia** (~92%). Arrastar com o
dedo (com velocidade e "encaixe"), tocar na alça alterna, rolar o conteúdo só na altura cheia.

- **Recolhida:** avatar + nome + frase de status + bateria. Sempre visível sobre a barra de abas.
- **Meia:** endereço (carregado sozinho), chips de bateria e ignição, **3 botões grandes**:
  Bloquear/Desbloquear (com confirmação; se o rastreador não suporta, o botão some e aparece uma
  linha discreta no fim), Como chegar, Compartilhar. Resumo de hoje (km, tempo em movimento).
- **Cheia:** últimas viagens (atalho para Histórico), velocidade, última comunicação, odômetro,
  Lugares; bloco "Avançado" só para admin.
- **Desktop:** o mesmo conteúdo num painel fixo à esquerda (380px), nunca no meio do mapa.

### 2.5 Identidade visual (tokens)

Arquivo único: `src/common/theme/tokens.js`, consumido pelo `createTheme` (`theme.malveon.*`).

- Cores: marca `#10b981` (verde Malveon), tinta escura `#0f1115`, superfícies claras e escuras,
  status `moving`, `stopped`, `offline`, `nodata`, `danger` (bloqueio), `warning` (bateria baixa).
- Raios: 12 (controles), 20 (cards), 28 (sheet). Sombras: 3 níveis suaves.
- Tipografia: Inter ou Manrope (auto-hospedada via `@fontsource`), escala 12/14/16/20/24/32,
  pesos 500/600/700, **sem CAIXA ALTA** em botões (`textTransform: 'none'`).
- Espaçamento base 4px; botões principais com 48px de altura no celular.
- Tema segue o sistema por padrão, com escolha em Conta > Aparência. Login sempre na identidade
  escura da marca. Loader com o logo, na cor do tema atual.

---

## 3. Frentes paralelas

### 3.1 Como cada agente trabalha (vale para todos)

```powershell
git worktree add .claude/worktrees/dev-front -b 2.0-dev-front master
cd .claude/worktrees/dev-front
npm ci
Copy-Item ..\..\..\.env.local .env.local   # TRACCAR_URL=http://localhost:8083 (Traccar LOCAL)
```

- **Não suba nada na porta 3000** (é do checkout principal). Portas: `dev-ux` 3001, `dev-front`
  3002, `dev-mobile` 3003, `dev-front-2` 3004, `testador` 3005. Use a configuração do
  `.claude/launch.json` com o nome do seu cargo (criada na Fase 0) ou `npm run dev -- --port 300X --strictPort`.
- Valide com `npm run lint` (zero warnings) e `npm run build` antes de cada commit.
- Commits `2.0: ...`, sem push, sem coautoria. Teste em 375×812 e 1280×800.
- **Só edite os arquivos da sua frente.** Precisa de algo num arquivo de outra frente? Peça ao dono
  (pela pasta de notas compartilhada ou pelo Orquestrador) com a mudança mínima descrita.
  Arquivos que ninguém listou (ex.: `src/store/*`, `src/settings/*Page.jsx` não citados) podem ser
  **lidos e importados**, nunca editados, a não ser pelo dono indicado na tabela 3.7.
- **Traduções:** ninguém edita `pt_BR.json`, `pt.json`, `en.json` na 2.0 (na v1 isso gerou conflito
  em todo merge). Cada frente tem seus próprios arquivos de overlay (Fase 0):
  `src/resources/l10n/malveon/<cargo>/pt_BR.json`, `pt.json`, `en.json`. O overlay vence a base,
  então serve também para **corrigir** textos antigos (ex.: `deviceTitle` = "Scooter").
  Prefixo de chave por frente: `ux*`, `map*`/`home*`, `sheet*`/`history*`, `account*`/`alerts*`/`adm*`.
- Use `useTheme().malveon` (tokens), `vehicleStatus.js` e `format.js` da Fase 0. Nada de cor fixa.

### 3.2 Fase 0: fundação (sequencial, `dev-ux`, curta)

Feita **antes** das outras frentes criarem suas worktrees e mesclada na `master` (com aprovação do
dono). É pequena de propósito: só cria os pontos de integração, sem redesenhar telas.

1. `src/common/theme/tokens.js` + ligação em `theme/index.js` (`theme.malveon`), `palette.js`
   lendo os tokens, `components.js` com `textTransform: 'none'` e raios.
2. Overlay de traduções: `LocalizationProvider.jsx` carrega `src/resources/l10n/malveon/*/<lang>.json`
   (com `import.meta.glob`) e mescla por cima da base; cria as pastas vazias dos 4 cargos
   (`{}` em cada arquivo).
3. `src/common/util/vehicleStatus.js`: **uma** função de status para mapa, lista e sheet:
   `getVehicleStatus(device, position, now) → 'moving' | 'stopped' | 'offline' | 'nodata'`,
   `statusLabelKey(status)`, `statusSince(device, position)`. Regra: offline ou posição com mais de
   X min ⇒ não mostrar velocidade/ignição como atuais.
4. `src/common/util/format.js`: `formatKm` ("0,5 km"), `formatDuration` ("12 min", "1 h 05 min"),
   `formatSince` ("há 5 min"), `formatSpeed`, tudo com `Intl` em pt-BR.
5. `src/common/components/EmptyState.jsx` (ícone/ilustração, título, texto, ação opcional).
6. Páginas-placeholder (só um `EmptyState` "Em construção") e rotas no `Navigation.jsx`:
   `/history` → `src/history/HistoryPage.jsx`, `/alerts` → `src/alerts/AlertsPage.jsx`,
   `/account` → `src/account/AccountPage.jsx`, `/admin` → `src/admin/AdminHome.jsx`.
   Componente `src/admin/AdminRoute.jsx` (placeholder que só renderiza `children`) envolvendo
   `/settings/*`, `/reports/*` e `/admin/*`.
7. Placeholders de contrato (props já definidas, implementação mínima):
   `src/common/components/BottomSheet.jsx` (ver 3.8).
8. `.claude/launch.json` com uma configuração por cargo (portas 3001–3005, `--strictPort`).

Pronto quando: lint e build verdes, app abre igual à v1 (sem regressão visual além dos botões sem
caixa alta), as 4 rotas novas mostram o placeholder, uma chave de teste no overlay aparece traduzida.
Cada placeholder passa a pertencer à frente indicada abaixo.

### 3.3 Frente `dev-ux`: design system, login, navegação

**Objetivo:** identidade Malveon forte e a casca de navegação de 4 abas.

**Arquivos (cria/edita):**
- `src/common/theme/*` (tokens, palette, components, dimensions, index), `src/AppThemeProvider.jsx`
- `src/login/*` (LoginPage, LoginLayout, LogoImage, RegisterPage, ResetPasswordPage, ChangeServerPage)
- `src/common/components/BottomMenu.jsx`, novo `src/common/components/NavRail.jsx` (desktop)
- `src/App.jsx`, `src/Navigation.jsx` (único dono de rotas)
- `src/common/components/Loader.jsx`, `EmptyState.jsx`, `LocalizationProvider.jsx`
- `src/common/util/format.js`, `src/common/util/vehicleStatus.js` (só na Fase 0; depois passa a `dev-front`)
- `index.html`, `public/styles.css`, `vite.config.js` (só manifest/cores), `package.json` (só deps de fonte), `.claude/launch.json`
- `src/resources/images/*` (logo/marca), `src/resources/l10n/malveon/dev-ux/*`

**Entregas:**
1. Fase 0 (acima).
2. Tokens completos claro/escuro + fonte; overrides MUI (Button, Card, Chip, TextField, Dialog,
   BottomNavigation) com raios, sombras e alturas da marca.
3. Login novo: marca forte (logo corrigido, sem "ENTERPRISE SAAS"), frase curta, campos grandes,
   "Esqueci minha senha", erro amigável, idioma num ícone discreto, QR só no app nativo.
   Corrigir o achado 16 (login preso após Sair e entrar com outra conta).
4. Barra inferior Mapa / Histórico / Alertas (badge de não lidos via `state.events`) / Conta, que
   navega direto para `/account` (sem menu). Trilho lateral no desktop com o mesmo conteúdo e o
   escudo "Admin" só para admin/manager. Esconder a barra nas telas do Modo administrador.
5. Loader com o logo, na cor do tema; remover o flash escuro.

**Pronto quando:** login e navegação aprovados em 375 e 1280; nenhum botão em caixa alta; zero
cor fixa nos arquivos da frente; trocar o tema em Conta muda tudo sem recarregar.

### 3.4 Frente `dev-front`: mapa, marcadores e tela principal

**Objetivo:** mapa limpo em quase 100% da tela com marcadores modernos e câmera inteligente.

**Arquivos (cria/edita):**
- `src/main/MainPage.jsx` (dono; ponto de integração com o sheet), `MainMap.jsx`, `MainToolbar.jsx`,
  `DeviceList.jsx`, `DeviceRow.jsx`, `useFilter.js`, novo `src/main/home/*` (fileira de avatares, empty state da home)
- `src/map/**` inteiro (`MapView`, `useMapStyles`, `preloadImages`, `mapUtil`, `MapMarkers`,
  `MapPositionMarkers`, `MapPadding`, `main/*`, `control/*`, `draw/*`, `overlay/*`), novo `src/map/markers/*`
- `src/common/util/vehicleStatus.js` (dono após a Fase 0), `src/store/devices.js`, `src/store/session.js`
- `src/resources/l10n/malveon/dev-front/*`

**Entregas:**
1. Marcador avatar circular com anel de status e pulso em movimento (imagens geradas em canvas ou
   camada de círculo animada); selecionado em destaque; pílula de nome só com 2+ scooters.
2. Câmera: enquadrar as scooters no carregamento; voo suave ao selecionar respeitando o padding
   do sheet (`onHeightChange`, ver 3.8); botão "centralizar".
3. Controles: só centralizar, minha localização e camadas; régua/busca/sino fora para o cliente.
   Estilo de mapa claro/escuro acompanhando o tema; rótulos em pt quando o estilo permitir.
4. `MainPage` nova: sem `DashboardKpi`, sem `EventsDrawer`, sem lista fixa. Uma scooter ⇒ já
   selecionada. 2+ ⇒ fileira de avatares no topo. Zero scooters ⇒ `EmptyState` "Nenhuma scooter
   por aqui ainda" com o WhatsApp de suporte (`admin/plans.js`). Desktop: coluna esquerda com
   `VehicleSheet variant="panel"` (selecionada) ou lista de avatares.
5. `MainToolbar`: sem "+", sem tema; busca só com 4+ scooters. `DeviceRow`: tirar o menu de
   bloqueio duplicado (o bloqueio vive só no sheet).
6. Mapa sem "tela bege" demorada: mostrar fundo da cor do tema enquanto os tiles carregam.

**Pronto quando:** abrir o app com 1 scooter mostra a scooter centralizada com o sheet em meia
altura; status do marcador = status do sheet (mesma função); nenhum controle técnico para o
cliente; console sem erros na tela do mapa.

### 3.5 Frente `dev-mobile`: bottom sheet, gestos e Histórico

**Objetivo:** o sheet estilo Life360 com 3 alturas, o painel lateral equivalente e a aba Histórico.

**Arquivos (cria/edita):**
- `src/common/components/BottomSheet.jsx` (dono após a Fase 0)
- `src/main/VehicleSheet.jsx`, `src/main/vehicle/*` (VehicleActions, VehicleStats, TodaySummary,
  LockDialog, useEngineCommands, vehicleUtils)
- `src/history/*` (HistoryPage e componentes novos), `src/other/ReplayPage.jsx`
- `src/main/MotionController.jsx`, `src/main/components/MotionBar.jsx`
- `src/common/components/AddressValue.jsx` (endereço automático)
- `src/resources/l10n/malveon/dev-mobile/*`

**Entregas:**
1. `BottomSheet`: 3 encaixes (recolhida/meia/cheia), arraste por pointer events com velocidade,
   alça clicável, teclado (setas/Enter), `prefers-reduced-motion`, sem conflito com o pan do mapa,
   respeita a barra inferior e a safe-area. Informa a altura (`onHeightChange`).
2. `VehicleSheet` com o conteúdo da seção 2.4: frase de status de `vehicleStatus.js`, endereço
   automático (sem link "Mostrar Endereço"), 3 botões grandes, aviso de "bloqueio indisponível"
   discreto no fim, números com `format.js`. `variant="panel"` para o desktop.
   **Nunca** enviar comando real: testar só com a scooter de teste do Traccar local.
3. Histórico (`/history`): seletor Hoje/Ontem/calendário, resumo (km, tempo em movimento,
   viagens), linha do tempo de viagens e paradas (`/api/reports/trips` e `/stops`), tocar numa
   viagem abre o replay no mapa com player grande. `ReplayPage` com título pt-BR e player que não
   cobre os controles. Empty state "Sem viagens neste dia".

**Pronto quando:** arrastar funciona suave em 375×812 (toque emulado) e com mouse; as 3 alturas
encaixam; o mapa recebe o padding certo; o painel desktop não cobre o mapa; Histórico abre "Hoje"
direto para o cliente com 1 scooter.

### 3.6 Frente `dev-front-2`: Conta, Alertas, Lugares e Modo administrador

**Objetivo:** tirar o Traccar da frente do cliente e organizar o que é técnico num admin limpo.

**Arquivos (cria/edita):**
- `src/account/*` (AccountPage e seções), `src/alerts/*` (AlertsPage, feed, interruptores)
- `src/admin/*` (AdminHome, AdminRoute, ClientsPage, ClientPage, NewClientWizard,
  SubscriptionBanner, plans.js, subscription.js, clientsApi.js, components/*)
- `src/main/DashboardKpi.jsx` (vai para o AdminHome), `src/main/EventsDrawer.jsx` (reaproveitar no feed)
- `src/common/components/PageLayout.jsx`, `SideNav.jsx`, `NavBar.jsx` (a casca do Modo administrador)
- `src/settings/**`, `src/reports/**`, `src/other/GeofencesPage.jsx`, `GeofencesList.jsx`,
  `EventPage.jsx`, `PositionPage.jsx`, `src/store/events.js`, `src/store/geofences.js`
- `src/common/util/formatter.js`, `src/common/attributes/*`
- `src/resources/l10n/malveon/dev-front-2/*`

**Entregas:**
1. **Conta** (`/account`): cabeçalho com avatar/nome; Perfil (nome, e-mail, telefone), Trocar
   senha, Aparência (Sistema/Claro/Escuro), Notificações neste celular (o botão "Ativar alertas"
   que hoje está em Preferências), Minha assinatura (plano e vencimento, só leitura), Suporte
   (WhatsApp), item "Modo administrador" (só admin/manager), **Sair** em vermelho.
2. **Alertas** (`/alerts`): feed agrupado por dia com ícones e frases ("Scooter ligada às 14:02",
   "Saiu de Casa"), empty state amigável, marcar como lido (badge da barra). Interruptores simples
   ("Avisar quando ligar", "quando se mover", "quando entrar/sair de um lugar", "bateria
   cortada") que criam/removem as notificações Traccar por baixo. Só no Traccar local.
3. **Lugares** (cercas): renomear tudo para "Lugares" (cliente) e simplificar criar/editar
   (nome + raio no mapa). Acessível em Alertas e no atalho do sheet.
4. **Modo administrador** (`/admin`): hub com cartões e KPIs; Clientes & Assinaturas restilizado
   (corrigir "Basico", "dia(s)", título); "Relatórios avançados" e "Configurações avançadas"
   reaproveitando as páginas atuais dentro de um `PageLayout` limpo (drawer sem corte no celular,
   tabelas sem rolagem horizontal da página, empty states, rótulos corrigidos: "Gestão de Frota" ⇒
   "Scooters/Dispositivos"). `AdminRoute` real: não-admin é redirecionado para `/`.
5. Corrigir os avisos de console das telas da frente (key em spread, `justifyContent`).

**Pronto quando:** o cliente comum nunca vê Token, Atributos, Calendários, Servidor, relatórios
técnicos ou a palavra "dispositivo"; `/settings/*` e `/reports/*` redirecionam o cliente;
admin chega a tudo que tinha na v1 em no máximo 2 toques a partir de Conta ou do trilho.

### 3.7 Mapa de donos e pontos de integração

| Arquivo / área | Dono | Outros podem | Integração |
|---|---|---|---|
| `Navigation.jsx`, `App.jsx` | dev-ux | ler | rotas novas só via Fase 0; pedido ao dev-ux se faltar alguma |
| `theme/*`, `AppThemeProvider.jsx` | dev-ux | usar `theme.malveon` | pedir token novo ao dev-ux |
| `LocalizationProvider.jsx` | dev-ux | — | cada um só no seu `l10n/malveon/<cargo>/` |
| `l10n/pt_BR.json`, `pt.json`, `en.json` (base) | ninguém | — | correções via overlay |
| `MainPage.jsx` | dev-front | — | renderiza `<VehicleSheet>` (dev-mobile) e `<SubscriptionBanner>` (dev-front-2) |
| `VehicleSheet.jsx`, `vehicle/*` | dev-mobile | — | props fixas (3.8) |
| `BottomSheet.jsx` | dev-mobile | usar | props fixas (3.8) |
| `vehicleStatus.js` | dev-front (após Fase 0) | usar | mudança de API: avisar dev-mobile |
| `format.js` | dev-ux | usar | — |
| `formatter.js`, `attributes/*` | dev-front-2 | usar | — |
| `EmptyState.jsx` | dev-ux | usar | — |
| `map/**` | dev-front | usar (ex.: replay e cercas usam `MapRoutePath`, `MapGeofenceEdit`) | pedido ao dev-front |
| `store/devices.js`, `session.js`, `index.js` | dev-front | ler | slice nova = arquivo novo + 1 linha no `index.js` pelo dev-front |
| `store/events.js`, `geofences.js` | dev-front-2 | ler | badge de Alertas lê `state.events` |
| `settings/**`, `reports/**`, `PageLayout.jsx` | dev-front-2 | ler | — |
| `package.json` | dev-ux | — | dependência nova: pedir ao dev-ux |
| `docs/PLANO-2.0.md` | tech-lead | ler | notas de cada frente vão na pasta de notas |

### 3.8 Contratos entre frentes

```jsx
// BottomSheet (dev-mobile)
<BottomSheet
  snap="peek" | "half" | "full"        // controlado
  onSnapChange={(snap) => {}}
  onHeightChange={(px) => {}}          // altura visível, para o padding do mapa
  peekContent={<.../>}                 // sempre visível
  bottomOffset={56}                    // altura da barra de abas (+ safe-area)
>
  {conteúdo rolável}
</BottomSheet>

// VehicleSheet (dev-mobile), usado pelo MainPage (dev-front)
<VehicleSheet
  deviceId={id}
  variant="sheet" | "panel"            // panel = coluna esquerda no desktop
  onClose={() => {}}
  onHeightChange={(px) => {}}          // repassado do BottomSheet
/>
```

```js
// vehicleStatus.js (Fase 0)
getVehicleStatus(device, position, now = Date.now()) // 'moving' | 'stopped' | 'offline' | 'nodata'
statusLabelKey(status)                               // chave l10n
statusSince(device, position)                        // Date do início do estado, para "há 12 min"
// cores: theme.malveon.status[status]
```

### 3.9 Ordem e dependências

```
Fase 0  dev-ux (fundação)  ──► merge na master (aprovação do dono)
                               │
Fase 1  (paralelo)             ├─ dev-ux       design system, login, navegação
                               ├─ dev-front    mapa, marcadores, MainPage
                               ├─ dev-mobile   BottomSheet, VehicleSheet, Histórico
                               └─ dev-front-2  Conta, Alertas, Lugares, Modo administrador
                               │
Fase 2  merge na ordem: dev-ux → dev-front → dev-mobile → dev-front-2
        testador valida a branch integrada; correções voltam para o dono do arquivo
```

- `dev-front` e `dev-mobile` se encontram só no `MainPage` ↔ `VehicleSheet` (props acima).
  Até a integração, o `dev-front` usa o `VehicleSheet` atual e o `dev-mobile` testa o sheet numa
  rota de rascunho dentro dos próprios arquivos ou no `MainPage` local sem commitar.
- `dev-front-2` não depende de ninguém além da Fase 0.
- Cada frente deixa uma nota de entrega em `side-session-notes/.../<cargo>.md`: commits, o que
  mudou fora do previsto e o que o testador deve olhar.

---

## 4. Roteiro do `testador`

Worktree `2.0-testador` criada a partir da branch integrada (após os merges da Fase 2), porta 3005,
Traccar local. Antes: rodar `scripts/seed-dev.ps1 -Port 8083 -OsmAndPort 5056` para restaurar os
dados. **Nunca** apontar para a produção nem bloquear algo que não seja a "Scooter de teste".

### 4.1 Viewports

- Celular 375×812 (toque emulado), celular pequeno 360×640, tablet 768×1024, desktop 1280×800 e 1440×900.
- Tema claro e escuro em cada um. Em todos: `document.documentElement.scrollWidth === clientWidth`
  (sem rolagem horizontal) em todas as telas.

### 4.2 Fluxos

| # | Perfil | Fluxo | Esperado |
|---|---|---|---|
| T1 | qualquer | Login com senha errada e certa; Enter envia | erro amigável; entra; sem "ENTERPRISE SAAS"/QR |
| T2 | admin → cliente | Sair e entrar com outra conta sem recarregar | entra direto no mapa (achado 16) |
| T3 | admin (1 scooter) | Abrir o app | scooter centralizada, sheet em meia altura, nada de mapa-múndi |
| T4 | admin | Arrastar o sheet: recolhida ↔ meia ↔ cheia; tocar na alça; rolar a cheia | encaixa, mapa ganha padding, marcador nunca fica escondido |
| T5 | admin | Status: posição antiga (>X min) e posição nova em movimento (enviar pelo OsmAnd local) | marcador, sheet e frase concordam; sem velocidade "atual" de posição velha |
| T6 | admin | Como chegar / Compartilhar / Bloquear (scooter de teste) | abre Maps/Waze; copia link; confirmação; comando só no Traccar local |
| T7 | cliente sem scooter | Abrir o app | empty state amigável com suporte, sem KPIs nem mapa-múndi preto |
| T8 | qualquer | Histórico: Hoje, Ontem, dia sem dados, tocar numa viagem, replay | resumo e linha do tempo; empty state; player legível |
| T9 | qualquer | Alertas: feed vazio, gerar evento (ligar ignição no OsmAnd local), badge, ligar/desligar interruptor | frase amigável; badge some ao ler; notificação criada/removida no Traccar local |
| T10 | qualquer | Lugares: criar, editar raio, apagar | nomes consistentes ("Lugares") |
| T11 | qualquer | Conta: trocar nome, trocar senha (de teste), tema, Sair | salva; tema muda sem recarregar |
| T12 | cliente | Abrir à mão `/settings/preferences`, `/settings/server`, `/reports/logs`, `/admin/clients` | redireciona para `/` |
| T13 | admin | Modo administrador: Clientes (filtros, renovar, suspender), Relatórios avançados, Configurações avançadas | tudo da v1 acessível em ≤ 2 toques; drawer sem corte; tabelas sem rolar a página |
| T14 | admin | 2+ scooters (criar uma segunda no Traccar local) | fileira de avatares; trocar seleção; câmera acompanha |
| T15 | qualquer | PWA: instalar, abrir offline (tela amigável), atualização | sem tela branca |

### 4.3 Checagens em toda tela

- Console: **zero erros e zero warnings do app** (avisos do estilo do mapa de terceiros listados à parte).
- Rede: nenhum 4xx/5xx inesperado; nenhuma chamada para fora do Traccar local além de tiles e Maps.
- Textos: tudo em pt-BR, sem chaves cruas (`sheetFoo`), sem CAIXA ALTA, sem "dispositivo",
  "Hora GPS", "Atributos", "Desconhecido" na área do cliente; números com vírgula decimal.
- Visual: alvos de toque ≥ 44px; nada sobreposto; foco visível no teclado.
- `npm run lint` (zero warnings) e `npm run build` verdes na branch integrada.

Saída do testador: `docs/TESTES-2.0.md` com tabela T1–T15 (ok/falha, viewport, print), bugs com
passos e o arquivo/dono responsável.

---

## 5. Fora do escopo da 2.0 (anotar, não fazer)

- Foto/avatar personalizado da scooter (upload), multi-membro estilo "círculo" com pessoas.
- Cobrança automática do SaaS; troca de H2 por PostgreSQL (ver `docs/ROADMAP-SAAS.md`).
- Reescrever os 13 relatórios: na 2.0 eles só ficam no Modo administrador com casca limpa.
