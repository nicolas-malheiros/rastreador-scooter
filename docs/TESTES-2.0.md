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

## Bugs

Formato: `B<n> [dono] título` · severidade · passos · esperado vs obtido · arquivo · print.

_(nenhum registrado ainda)_

## Resumo final

_(preencher: fluxos ok / total, bugs por dono, bloqueios da entrega)_
