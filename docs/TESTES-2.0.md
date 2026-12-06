# Malveon 2.0: relatório de testes

Roteiro: `docs/PLANO-2.0.md`, seção 4. Testador: worktree `testador`, branch `2.0-testador`.
Ambiente: Traccar LOCAL (8083, OsmAnd 5056), front em http://localhost:3005. Nunca produção.
Status: **esqueleto preparado; nenhum teste executado** (aguardando "branch integrada pronta").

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
| T1 | Login errado/certo; Enter envia; sem "ENTERPRISE SAAS"/QR | qualquer | | | | |
| T2 | Sair e entrar com outra conta sem recarregar | admin → cliente | | | | |
| T3 | Abrir o app: scooter centralizada, sheet em meia altura | admin (1 scooter) | | | | |
| T4 | Arrastar sheet (recolhida/meia/cheia), alça, rolar cheia | admin | | | | |
| T5 | Status: posição antiga e posição nova em movimento | admin | | | | |
| T6 | Como chegar / Compartilhar / Bloquear (só "Scooter de teste") | admin | | | | |
| T7 | Cliente sem scooter: empty state com suporte | cliente | | | | |
| T8 | Histórico: Hoje, Ontem, dia vazio, viagem, replay | qualquer | | | | |
| T9 | Alertas: feed vazio, evento, badge, interruptor | qualquer | | | | |
| T10 | Lugares: criar, editar raio, apagar | qualquer | | | | |
| T11 | Conta: nome, senha de teste, tema, Sair | qualquer | | | | |
| T12 | Rotas técnicas por URL redirecionam para `/` | cliente | | | | |
| T13 | Modo administrador: Clientes, Relatórios, Config. avançadas | admin | | | | |
| T14 | 2+ scooters: avatares, trocar seleção, câmera | admin | | | | |
| T15 | PWA: instalar, offline, atualização | qualquer | | | | |

Resultado: ok / falha / parcial / não testado. Evidência: caminho do print em `docs/screenshots/testes-2.0/`.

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

## Observações / limitações do ambiente

- Traccar local sem geocoder (204) e a "Scooter de teste" OsmAnd não aceita comandos: T6 Bloquear não pôde ser exercitado; checar só a ausência do botão e a linha discreta no fim do sheet.
- "Cliente Vencido" no seed aparece como Ativo, vencimento 03/01/2027: alguém renovou durante os testes das frentes (dados do Traccar local são compartilhados). Para o T13 de suspender/renovar, ajustar `expirationTime` antes.
- A ferramenta de drag do painel não emite movimentos intermediários; arrastes do sheet foram validados com eventos de ponteiro sintéticos.

## Resumo final

_(preencher: fluxos ok / total, bugs por dono, bloqueios da entrega)_
