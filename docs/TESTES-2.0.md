# Malveon 2.0: relatório de testes

Roteiro: `docs/PLANO-2.0.md`, seção 4. Testador: worktree `testador`, branch `2.0-testador`.
Ambiente: Traccar LOCAL (8083, OsmAnd 5056), front em http://localhost:3005. Nunca produção.
Status: **rodada 1 concluída (parcial)** na branch integrada `2.0-integracao` (HEAD 83e486ae). O que não foi coberto está como "não testado".

## Preparação

```powershell
npm ci
npm run dev -- --port 3005 --strictPort
.\scripts\testes-2.0.ps1 -Acao Restaurar        # remove dispositivos extras e roda o seed
.\scripts\testes-2.0.ps1 -Acao Mover            # 123 em movimento
.\scripts\testes-2.0.ps1 -Acao Parar            # 123 parada
.\scripts\testes-2.0.ps1 -Acao Antiga           # posição de 3 h atrás (T5)
.\scripts\testes-2.0.ps1 -Acao SemDados         # dispositivo sem posição
.\scripts\testes-2.0.ps1 -Acao IgnicaoLigar     # evento (T9); IgnicaoDesligar também existe
.\scripts\testes-2.0.ps1 -Acao SegundaScooter   # T14
.\scripts\testes-2.0.ps1 -Acao ScooterDoCliente # cliente com scooter
.\scripts\testes-2.0.ps1 -Acao Estado           # leitura
```

Posição avulsa pela 5056 (velocidade em nós; 11 nós ≈ 20 km/h):

```powershell
curl.exe "http://localhost:5056/?id=123&lat=-26.9150&lon=-49.0600&speed=11&bearing=45&batteryLevel=78&ignition=true&timestamp=$([DateTimeOffset]::UtcNow.ToUnixTimeSeconds())"
curl.exe "http://localhost:5056/?id=123&lat=-26.9150&lon=-49.0600&speed=0&batteryLevel=78&ignition=true&timestamp=$([DateTimeOffset]::UtcNow.ToUnixTimeSeconds())"
```

Rolagem horizontal (colar no console, em cada tela/viewport):

```js
({ ok: document.documentElement.scrollWidth === document.documentElement.clientWidth,
   scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth })
```

Credenciais de teste: topo de `scripts/seed-dev.ps1`. Clientes: ativo@, vencendo@, vencido@ `local.test` (sem scooter, até rodar `-Acao ScooterDoCliente`).

## Viewports (cada um em tema claro e escuro)

375×812 (toque) · 360×640 · 768×1024 · 1280×800 · 1440×900

## Fluxos T1–T15

| # | Fluxo | Perfil | Viewport | Resultado | Evidência | Bug / dono |
|---|---|---|---|---|---|---|
| T1 | Login errado/certo; Enter envia; sem "ENTERPRISE SAAS"/QR | qualquer | 375 (escuro) | ok | Erro "E-mail ou senha incorretos. Confira e tente de novo."; Enter envia; entra no mapa; sem ENTERPRISE SAAS/QR | — |
| T2 | Sair e entrar com outra conta sem recarregar | admin → cliente | 375 | ok | Sair → login como outra conta sem recarregar → cai direto no mapa (cliente e depois admin) | — |
| T3 | Abrir o app: scooter centralizada, sheet em meia altura | admin (1 scooter) | 375, 768, 1280 | ok | Scooter selecionada, sheet em meia altura (painel no desktop), sem mapa-múndi | — |
| T4 | Arrastar sheet (recolhida/meia/cheia), alça, rolar cheia | admin | 375 | parcial ok | Alça abre a cheia; arrasto sintético da cheia vai à recolhida; mapa com padding na recolhida/meia; na cheia o marcador fica atrás (B3) | B3 [dev-mobile] |
| T5 | Status: posição antiga e posição nova em movimento | admin | 375 | ok | "Scooter sem sinal": "Parada há 3 h", sem velocidade nem ignição; "Scooter de teste" em movimento concorda entre marcador, sheet e Histórico | — |
| T6 | Como chegar / Compartilhar / Bloquear (só "Scooter de teste") | admin | 375 | ok (com B8) | Como chegar abre menu Google Maps/Waze (Waze abre `waze.com/ul?ll=-26.9165,-49.0622&navigate=yes`); Compartilhar oferece "Link ao vivo (24 h)" e "Localização atual (Google Maps)" e chama o compartilhamento do sistema; Bloquear não aparece (rastreador não aceita comando). Porém o link ao vivo gerado não autentica (B8) | B8 [dev-mobile] |
| T7 | Cliente sem scooter: empty state com suporte | cliente | 375 (escuro) | ok | "Nenhuma scooter por aqui ainda" + "Falar com o suporte", sem KPIs nem mapa-múndi | — |
| T8 | Histórico: Hoje, Ontem, dia vazio, viagem, replay | qualquer | 375 | ok (com B1, B4) | Hoje (resumo, linha do tempo, "Ver trajeto do dia"), Ontem e outro dia via "Escolher dia" ("Sem viagens neste dia" com texto amigável), tocar na viagem abre o replay com player e mapa; com várias scooters o Histórico mostra chips de scooter | B1, B4 [dev-mobile] |
| T9 | Alertas: feed vazio, evento, badge, interruptor | qualquer | 375 | ok | Feed amigável com ícones; interruptor "A scooter for ligada" cria/remove `ignitionOn:web` no Traccar local; com a notificação ativa, ignição ligada gerou o badge "1" em Alertas (chegou com atraso de alguns segundos), que some ao abrir Alertas. O badge não sobrevive a recarregar a página (estado só em memória) | — |
| T10 | Lugares: criar, editar raio, apagar | qualquer | 375 | ok | Novo lugar (nome + raio 150 m) cria círculo no Traccar; editar raio para 210 m salva; Apagar pede confirmação ("Apagar este lugar?") e remove. Nomes consistentes ("Lugares", "lugar") | — |
| T11 | Conta: nome, senha de teste, tema, Sair | qualquer | 375 | ok | Perfil: nome alterado e salvo (confirmado em `/api/session`); Trocar senha: senhas diferentes desabilitam Salvar com "As senhas não são iguais"; senha válida mostra "Senha alterada"; tema muda sem recarregar; Sair ok. Senha e nome de teste revertidos | — |
| T12 | Rotas técnicas por URL redirecionam para `/` | cliente | 375 (cliente) | ok | `/settings/preferences`, `/settings/server`, `/reports/logs`, `/admin/clients`, `/admin` redirecionam para `/` | — |
| T13 | Modo administrador: Clientes, Relatórios, Config. avançadas | admin | 375 | ok | Renovar (dialog com valor e nova data; grava `expirationTime` e `lastPaymentAt` no Traccar), Suspender (confirma, `disabled=true`, filtro Suspenso (1)) e Reativar funcionam; hub admin, Scooter, Usuários, Combinado, Viagens, Config. e Servidor carregam sem rolagem horizontal; drawer (320px, sem corte) tem "Voltar ao app"; tudo a ≤ 2 toques a partir de Conta | B9 (nit) |
| T14 | 2+ scooters: avatares, trocar seleção, câmera | admin | 375, 768 | ok | 5 scooters: fileira de avatares, trocar seleção, câmera voa, marcador visível acima do sheet. Em 1280/1440 a fileira não existe (B7) | B7 [dev-front] |
| T15 | PWA: instalar, offline, atualização | qualquer | Chrome embutido | parcial | Build ok: manifest com `display: standalone`, `start_url: /`, tema #0f1115 e 4 ícones; `sw.js` servido (317 entradas de precache). O navegador embutido não registra service workers ("unknown error when fetching the script"), então instalar, abrir offline e atualização não puderam ser verificados aqui: repetir no Chrome real | — |

Resultado: ok / falha / parcial / não testado. Evidência: o que foi observado (as capturas ficaram só na sessão do navegador, não versionadas).

## Checagens em toda tela

Marcar por tela (Login, Mapa, Sheet, Histórico, Alertas, Lugares, Conta, Admin, Clientes, Relatórios, Config.):

| Checagem | Login | Mapa | Sheet | Hist. | Alertas | Lugares | Conta | Admin |
|---|---|---|---|---|---|---|---|---|
| Console: zero erros/warnings do app | | | | | | | | |
| Rede: sem 4xx/5xx; só Traccar local, tiles e Maps | | | | | | | | |
| Sem rolagem horizontal (todos os viewports) | | | | | | | | |
| Textos pt-BR, sem chaves cruas, sem CAIXA ALTA | | | | | | | | |
| Sem "dispositivo", "Hora GPS", "Atributos", "Desconhecido" (cliente) | | | | | | | | |
| Números com vírgula decimal | | | | | | | | |
| Alvos de toque ≥ 44px | | | | | | | | |
| Nada sobreposto; foco visível no teclado | | | | | | | | |

Branch integrada: `npm run lint` (zero warnings): [ ] · `npm run build`: [ ]

## Resultados parciais (branch `2.0-integracao`, HEAD 83e486ae, merge `747b2906`)

Executado até agora só em **375×812, admin, Chrome do painel** (toque emulado por eventos de ponteiro; o drag do mouse da ferramenta não gera `pointermove` intermediário, então os arrastes foram feitos com `PointerEvent` sintético). Nada ainda em 360×640, 768×1024, 1280×800, 1440×900.

- `npm run lint`: verde (zero warnings). `npm run build`: verde (PWA com 317 entradas; só o aviso padrão de tamanho de chunk).
- T1 ok: erro "E-mail ou senha incorretos. Confira e tente de novo." com senha errada; Enter envia; entra no mapa; sem "ENTERPRISE SAAS" nem QR; sem rolagem horizontal.
- T3 ok: scooter selecionada, sheet em meia altura, sem mapa-múndi.
- T4 ok (375): tocar na alça vai a "cheia"; arraste para baixo a partir da cheia encaixa em "recolhida"; na recolhida o marcador fica visível. Na cheia (92%) o marcador fica atrás do sheet (ver B3).
- T5 parcial: marcador, sheet e Histórico concordam ("Em movimento · 41 km/h", "agora · 13:40"). Posição antiga ainda não testada.
- T6 parcial: "Como chegar" e "Compartilhar" aparecem; "Bloquear" não aparece (a scooter OsmAnd local não suporta comandos, então o botão some conforme o plano). Fluxo de bloqueio não testável neste ambiente (ver Observações).
- T8 parcial ok: Hoje (resumo, linha do tempo, "Ver trajeto do dia"), Ontem ("Sem viagens neste dia", com texto amigável), tocar numa viagem abre o replay com player e mapa. Replay: título truncado (B4).
- T9 parcial: feed em linguagem amigável com ícones; interruptor "A scooter for ligada" cria `ignitionOn:web` em `/api/notifications` e desligar remove. Badge/evento ao vivo ainda não testado.
- T11 parcial: Conta mostra Perfil, Trocar senha, Aparência, suporte, Modo administrador, Sair; trocar para Escuro muda o tema sem recarregar. Nome/senha não testados.
- T13 parcial: `/admin` (hub com KPIs) e `/admin/clients` (filtros, cartões) carregam sem rolagem horizontal em 375.
- Console em todas as telas visitadas: sem erros do app. Os únicos `404`/`401` são `GET /api/session` antes do login e o `401` da senha errada (comportamento normal do Traccar).

## Bugs

Formato: `B<n> [dono] título` · severidade · passos · esperado vs obtido · arquivo · print.

- **B1 [dev-mobile] Resumo do dia no Histórico corta o valor** · baixa · 375×812, `/history`, Hoje · esperado "1 h 20 min" completo · obtido "1 h 20 ..." truncado no cartão de resumo · `src/history/*` (resumo do dia).
- **B2 [dev-mobile] Frase de status no sheet recolhido/meia truncada** · baixa · 375×812, selecionar a scooter · esperado "Em movimento · 41 km/h" inteiro · obtido "Em movimento · 41 ..." (barra de bateria e botão fechar ocupam a linha) · `src/main/VehicleSheet.jsx`.
- **B3 [dev-mobile] Sheet cheio esconde o marcador** · baixa · 375×812, tocar na alça até "cheia" · esperado marcador sempre visível (plano 4.2 T4) · obtido só sobra uma faixa do mapa com a atribuição; o marcador fica atrás do sheet. Pelo plano a cheia é ~92%, então pode ser aceito: decisão do tech-lead · `src/common/components/BottomSheet.jsx`.
- **B4 [dev-mobile] Título do replay truncado** · baixa · 375×812, abrir viagem · "Trajeto · Scooter ..." cortado · `src/history/*` (replay).
- **B5 [dev-front] Endereço do sheet aparece como coordenadas** · baixa/ambiente · `GET /api/server/geocode` responde `204` no Traccar local (sem geocoder), então o sheet mostra "-26.91650°, -49.06220°". Já o Histórico mostra endereços (ex.: "300 Rua Paraguai, ...", com o número na frente: formato do endereço vindo do relatório). Confirmar com geocoder ligado e decidir o texto de fallback · `src/common/components/AddressValue.jsx`.

- **B8 [dev-mobile] "Link ao vivo" gerado não autentica** · alta (funcionalidade quebrada no Traccar local 6.x) · passos: admin, tocar na scooter, Compartilhar → "Link ao vivo (24 h)" · esperado link `/?token=<token>` que abre o acompanhamento · obtido `/?token={"token":"…","expiration":"…"}` (a resposta de `/api/share/device` é JSON e o código usa `response.text()` inteiro); `GET /api/session?token=<json>` devolve 400 e com só o token devolve 200. Corrigir lendo o campo `token` quando a resposta for JSON (e manter texto puro como fallback) · `src/main/vehicle/vehicleUtils.js` (`createServerShareLink`, ~linha 113); a tela de compartilhar do modo admin tem o mesmo padrão em `src/settings/SharePage.jsx:44` (dono dev-front-2). Confirmar a versão do Traccar de produção.
- **B9 [dev-front-2] Texto "reativado(a)" no diálogo Suspender** · nit · `Cliente Ativo perderá o acesso ao app até ser reativado(a)` · usar redação neutra · `src/admin/*` (Clientes).
- **B10 [dev-front] Rótulos em inglês nos controles do mapa** · nit · `aria-label`/tooltip "Zoom in", "Zoom out", "Drag to rotate map…", "Location not available" em `/geofences` · traduzir via `t()` nos controles MapLibre · `src/map/core/MapView.jsx`, `src/map/control/*`.
- **B6 [dev-front-2 / dev-mobile / dev-ux] Alvos de toque abaixo de 44px** · baixa · 375, 360 e 768: chips Hoje/Ontem do Histórico 40px (dev-mobile); abas Atividade/Lugares/Avisos 42px, linhas de interruptor de Avisos 38px e seletor Sistema/Claro/Escuro 39px (dev-front-2); "Abrir menu" do Modo administrador 40px (dev-ux); no admin, filtros 24px e botões Renovar/Suspender 30px (dev-front-2, aceitável em ferramenta de trabalho). Plano 2.1 e 4.3 pedem ≥ 44px.
- **B7 [dev-front] Sem seletor de scooter no desktop** · média · admin com 5 scooters, 1280×800 e 1440×900, painel aberto: não há fileira de avatares nem busca (nenhum botão "Scooter …" no DOM); trocar de scooter só clicando no marcador. No celular e no tablet a fileira existe. Esperado (plano 2.3): fileira no topo. Confirmar se é intencional · `src/main/MainPage.jsx`, `src/main/home/AvatarRow.jsx`.

## Observações / limitações do ambiente

- Telefone de suporte fixo no código (`SUPPORT_WHATSAPP` em `src/admin/plans.js:18` e `DEFAULT_SUPPORT_LINK` em `src/settings/PreferencesPage.jsx:50`), já presente na tag v1.0. O `CLAUDE.md` diz para nunca versionar telefones pessoais: decisão do dono (mover para configuração/variável se for número pessoal).

- Traccar local sem geocoder (204) e a "Scooter de teste" OsmAnd não aceita comandos: T6 Bloquear não pôde ser exercitado; checar só a ausência do botão e a linha discreta no fim do sheet.
- "Cliente Vencido" no seed aparece como Ativo, vencimento 03/01/2027: alguém renovou durante os testes das frentes (dados do Traccar local são compartilhados). Para o T13 de suspender/renovar, ajustar `expirationTime` antes.
- Observação a confirmar [dev-mobile]: ao abrir `/history` por URL com 5 scooters, o Histórico começou em "Scooter 2" (primeira da lista) e não na que estava selecionada no mapa; recarregar zera a seleção, então pode ser esperado.
- Cobertura: só 375 foi percorrido por fluxo; 360×640, 768×1024, 1280×800 e 1440×900 receberam a varredura de rolagem horizontal (sem rolagem nas 7 rotas, em todos) e o mapa principal. Tema claro só no Login e na Conta (375); o resto ficou em escuro. Falta: T10, T15, T6 (links), T9 badge, T11 nome/senha, T13 renovar/suspender/relatórios, "Escolher dia".
- Console: sem erros do app em todas as telas (só o 404 de `GET /api/session` antes do login e o 401 da senha errada, normais do Traccar). Nenhum 4xx/5xx inesperado; chamadas só para o Traccar local e tiles.
- Termos: nenhuma ocorrência de "dispositivo", "Hora GPS", "Atributos" ou "Desconhecido" na área do cliente; "Dispositivos" e "atributos" aparecem só no Modo administrador (permitido).
- A ferramenta de drag do painel não emite movimentos intermediários; arrastes do sheet foram validados com eventos de ponteiro sintéticos.

## Resumo final

- Fluxos: **13 ok** (T1, T2, T3, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14), **2 parciais** (T4, T15), **0 não testados**. Nenhuma falha de fluxo; o bug mais sério é B8 (link ao vivo quebrado). Nenhuma falha bloqueante encontrada.
- Bugs por dono: **dev-mobile** B8 (alta, `src/main/vehicle/vehicleUtils.js`), B1, B2, B3, B4 (baixos); **dev-front** B7 (média, `src/main/MainPage.jsx`), B5 (baixo/ambiente, `src/common/components/AddressValue.jsx`), B10 (nit, `src/map/**`); **dev-front-2** B9 (nit, `src/admin/*`) e, no mesmo B8, `src/settings/SharePage.jsx`; B6 (baixo) dividido entre dev-front-2, dev-mobile e dev-ux.
- Bloqueia a entrega: **B8** (o link ao vivo não abre; corrigir ou esconder a opção). Antes de liberar também: repetir T15 no Chrome real (instalar, offline, atualização) e decidir B7 (tech-lead). Não bloqueiam: B1–B6, B9, B10. Cobertura ainda rasa: fluxos feitos só em 375 (360/768/1280/1440 só com varredura de rolagem e mapa), T4 só no celular e drag com eventos sintéticos, sem iOS/Android reais.
- `npm run lint` e `npm run build` verdes na branch integrada.
