# Desenvolvimento local

Este guia sobe um **Traccar local em Docker** para você desenvolver e testar o front-end
da Malveon **sem tocar na produção**. Nenhum teste, script ou agente deve fazer login
ou chamar a API do servidor real.

```mermaid
flowchart LR
    curl["curl / script<br/>(simula rastreador)"] -- "HTTP :5055 (OsmAnd)" --> T
    B["Navegador<br/>localhost:3000"] --> V["Vite dev server<br/>(npm run dev)"]
    V -- "proxy /api e /api/socket" --> T["Traccar 6 local<br/>Docker :8082"]
    T --> DB[("H2<br/>docker/data")]
```

## Passo a passo rápido no Windows (Docker Desktop)

Todos os comandos são no **PowerShell**, na pasta raiz do repositório. As seções seguintes
detalham cada passo.

1. **Docker Desktop no ar.** Instale o [Docker Desktop](https://www.docker.com/products/docker-desktop/)
   (backend WSL 2), abra o programa e espere aparecer **Engine running**. Confira:

   ```powershell
   docker version
   ```

2. **Subir o Traccar local** (porta 8082 para web/API, 5055 para o OsmAnd):

   ```powershell
   docker compose -f docker/docker-compose.dev.yml up -d
   ```

   Espere uns 30 segundos e confira se o container está `Up`:

   ```powershell
   docker ps --filter name=malveon_traccar_dev
   ```

   Abrir <http://localhost:8082> no navegador deve mostrar a tela de login do Traccar.

3. **Apontar o front para o Traccar local.** Se ainda não existe `.env.local`, crie a partir do exemplo:

   ```powershell
   Copy-Item .env.example .env.local
   ```

   Se já existe (por exemplo, apontando para a produção), troque só a linha do `TRACCAR_URL`:

   ```powershell
   (Get-Content .env.local) -replace '^TRACCAR_URL=.*', 'TRACCAR_URL=http://localhost:8082' | Set-Content .env.local
   ```

   Confira se o arquivo tem `TRACCAR_URL=http://localhost:8082`:

   ```powershell
   Get-Content .env.local
   ```

4. **Reiniciar o `npm run dev`.** O Vite só lê o `.env.local` na hora em que sobe. No terminal onde
   ele está rodando, aperte `Ctrl+C` e rode de novo:

   ```powershell
   npm run dev
   ```

   No navegador, abra o endereço que o Vite mostrar (padrão `http://localhost:3000`) e recarregue
   com `Ctrl+Shift+R`, para o service worker do PWA não mostrar a versão em cache. Se aparecer
   logado com uma sessão antiga, saia: o Traccar local tem banco próprio e vazio.

5. **Criar o primeiro admin.** Na tela de login, clique em **Registrar** e crie uma conta de teste
   (ex.: `admin@local.test`). O primeiro usuário de um Traccar novo vira administrador. Não use a
   sua senha de produção.

6. **Simular a scooter (OsmAnd na 5055).** Em **Configurações → Dispositivos → +**, cadastre
   "Scooter teste" com identificador `123` (fictício; nunca use o IMEI real). Depois mande uma posição:

   ```powershell
   curl.exe "http://localhost:5055/?id=123&lat=-23.55052&lon=-46.63331&speed=0&ignition=true"
   ```

   A scooter aparece no mapa. Para vê-la andando, use o loop da seção
   [Um trajeto](#um-trajeto-para-testar-mapa-kpis-e-relatórios).

7. **Conferir que não é a produção:** a lista de dispositivos deve ter **só** os de teste. Se
   aparecerem veículos reais, o `.env.local` não foi lido: repita os passos 3 e 4.

Para parar o Traccar local (o banco em `docker/data/` é mantido):

```powershell
docker compose -f docker/docker-compose.dev.yml stop
```

## Pré-requisitos

- Node.js 22+ (o CI usa Node 22)
- Docker Desktop (Windows/macOS) ou Docker Engine + Compose v2 (Linux)
- `curl` (no Windows use `curl.exe`; no PowerShell, `curl` sozinho pode ser um alias do `Invoke-WebRequest`)

## 1. Subir o Traccar local

Na raiz do repositório:

```powershell
docker compose -f docker/docker-compose.dev.yml up -d
```

Acompanhe o log até aparecer algo como `Started Server` / `Jetty started`:

```powershell
docker compose -f docker/docker-compose.dev.yml logs -f traccar
```

O que fica disponível (só em `127.0.0.1`, não aparece na sua rede):

| Porta | Uso |
|------:|-----|
| 8082  | Interface web original do Traccar, API REST e WebSocket |
| 5055  | Protocolo OsmAnd (HTTP), usado para simular posições |

Configuração: [`docker/traccar.xml`](../docker/traccar.xml). O banco H2 fica em `docker/data/`
(ignorado pelo git). Para começar do zero:

```powershell
docker compose -f docker/docker-compose.dev.yml down
```

```powershell
Remove-Item -Recurse -Force docker/data
```

## 2. Apontar o front-end para o Traccar local

```powershell
Copy-Item .env.example .env.local
```

O `vite.config.js` lê `TRACCAR_URL` do `.env.local` (padrão `http://localhost:8082`) e faz
proxy de `/api` e `/api/socket` para ele. Depois:

```powershell
npm ci
```

```powershell
npm run dev
```

Abra o endereço que o Vite mostrar (por padrão `http://localhost:3000`). Se a porta estiver
ocupada, use outra: `npm run dev -- --port 5173`.

## 3. Criar o primeiro administrador

Num Traccar recém-criado **o primeiro usuário registrado vira administrador**.

**Pela interface:** abra o front (`localhost:3000`) ou o Traccar direto (`localhost:8082`),
clique em **Registrar** e crie a conta. Use credenciais de teste, por exemplo
`admin@local.test`, nunca a sua senha real de produção.

**Pela API (PowerShell):**

```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:8082/api/users -ContentType 'application/json' -Body (@{ name = 'Admin Local'; email = 'admin@local.test'; password = 'admin-local-123' } | ConvertTo-Json)
```

Depois de criar o admin, desligue o auto-registro em **Configurações → Servidor → Registro**
se quiser simular o comportamento de produção.

## 4. Simular posições (protocolo OsmAnd)

O protocolo OsmAnd é um HTTP simples: cada requisição é uma posição. Como o
`docker/traccar.xml` liga `database.registerUnknown`, o dispositivo é criado sozinho na
primeira posição recebida. O administrador enxerga todos os dispositivos; para um usuário
comum vê-lo, cadastre-o (ou vincule-o) em **Configurações → Dispositivos** com o mesmo
identificador (`id`).

Cadastrar o dispositivo pela API (opcional):

```powershell
$cred = New-Object PSCredential('admin@local.test', (ConvertTo-SecureString 'admin-local-123' -AsPlainText -Force))
```

```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:8082/api/devices -Credential $cred -Authentication Basic -AllowUnencryptedAuthentication -ContentType 'application/json' -Body (@{ name = 'Scooter de teste'; uniqueId = '123' } | ConvertTo-Json)
```

> `-Authentication Basic` e `-AllowUnencryptedAuthentication` exigem PowerShell 7+.
> Isso só é aceitável porque é `localhost`; nunca mande senha por HTTP para fora da máquina.

### Uma posição

```powershell
curl.exe "http://localhost:5055/?id=123&lat=-23.55052&lon=-46.63331&speed=0"
```

Bash / Git Bash / Linux:

```bash
curl "http://localhost:5055/?id=123&lat=-23.55052&lon=-46.63331&speed=0"
```

Parâmetros úteis do OsmAnd:

| Parâmetro   | Significado |
|-------------|-------------|
| `id`        | Identificador do dispositivo (o "IMEI" de teste). Use valores fictícios como `123`. |
| `lat`, `lon`| Latitude e longitude em graus decimais |
| `timestamp` | Data/hora (Unix em segundos ou ISO 8601). Sem ele, usa a hora do servidor. |
| `speed`     | Velocidade em **nós** (1 nó ≈ 1,852 km/h) |
| `bearing`   | Direção em graus (0 = norte) |
| `altitude`, `accuracy`, `batt` | Altitude (m), precisão (m), bateria (%) |
| `ignition`, `motion` | Atributos extras (`true`/`false`), úteis para testar ignição/movimento |

### Um trajeto (para testar mapa, KPIs e relatórios)

PowerShell, uma posição a cada 3 segundos andando para nordeste:

```powershell
$lat = -23.55052; $lon = -46.63331; for ($i = 0; $i -lt 40; $i++) { $lat += 0.0004; $lon += 0.0003; curl.exe -s "http://localhost:5055/?id=123&lat=$lat&lon=$lon&speed=15&bearing=37&ignition=true&batt=87" | Out-Null; Write-Host "posicao $i -> $lat, $lon"; Start-Sleep -Seconds 3 }
```

Bash:

```bash
lat=-23.55052; lon=-46.63331
for i in $(seq 1 40); do
  lat=$(echo "$lat + 0.0004" | bc); lon=$(echo "$lon + 0.0003" | bc)
  curl -s "http://localhost:5055/?id=123&lat=$lat&lon=$lon&speed=15&bearing=37&ignition=true" > /dev/null
  echo "posicao $i -> $lat,$lon"; sleep 3
done
```

Para testar "parado" e "offline", envie posições com `speed=0` e depois pare de enviar:
o Traccar marca o dispositivo como offline após o timeout de status
(`status.timeout`, 10 minutos por padrão).

### Simular vários veículos

Basta trocar o `id` (`?id=124`, `?id=125`, ...). Use sempre identificadores fictícios.

## Atalho: popular tudo de uma vez

Com o Traccar local no ar, `scripts/seed-dev.ps1` cria o admin de teste, a scooter simulada com 3 posições e três clientes (assinatura ativa, vencendo e vencida) para testar o painel **Clientes & Assinaturas**:

```powershell
.\scripts\seed-dev.ps1
# se a 8082/5055 já estiverem ocupadas (veja docker/.env):
.\scripts\seed-dev.ps1 -Port 8083 -OsmAndPort 5056
```

## 5. Lint e build (o mesmo que o CI roda)

```powershell
npm run lint
```

```powershell
npm run build
```

O build sai em `build/`. Para publicar em produção, veja a seção **Deploy** do
[README](../README.md#deploy) e o script [`scripts/deploy.ps1`](../scripts/deploy.ps1).

## Problemas comuns

- **Porta 8082 já em uso:** troque o lado esquerdo do mapeamento no compose
  (ex.: `"127.0.0.1:18082:8082"`) e ajuste `TRACCAR_URL` no `.env.local`.
- **Front mostra erro de conexão / WebSocket:** confira se o container está de pé
  (`docker ps`) e se o `.env.local` existe. Reinicie o `npm run dev` após editar o `.env.local`.
- **Posição enviada, mas nada no mapa:** se você não está logado como admin, o dispositivo
  precisa estar vinculado ao seu usuário. Cadastre-o com o mesmo `uniqueId` do `id` usado no curl.
