# Segurança da infraestrutura Malveon

Checklist priorizado para deixar a produção pronta para receber clientes. Cada item explica
**o porquê** em linguagem simples e traz **passos concretos**. Os comandos são exemplos:
troque `SEU_DOMINIO`, `SEU_IP` etc. pelos valores reais **só no servidor**, nunca neste repositório.

## Situação atual (resumo)

```mermaid
flowchart LR
    U["Usuário<br/>(navegador/PWA)"] -- "HTTPS" --> CF["Cloudflare<br/>(proxy, SSL Flexível)"]
    CF -- "HTTP SEM criptografia<br/>porta 8082" --> VM["VM Oracle<br/>Traccar :8082"]
    X["Qualquer pessoa<br/>que saiba o IP"] -- "HTTP direto :8082<br/>(contorna a Cloudflare)" --> VM
    R["Rastreador 4G"] -- "TCP :5023 (GT06)" --> VM
```

Problemas: a senha trafega sem criptografia no trecho Cloudflare → Oracle, e a porta 8082 aberta
permite falar com o Traccar direto pelo IP, sem passar pela Cloudflare (sem WAF, sem rate limit,
sem HTTPS).

## Checklist em ordem de prioridade

| # | Item | Urgência | Esforço |
|---|------|----------|---------|
| 1 | [Criptografar Cloudflare → servidor (Tunnel ou Full strict)](#1-a-criptografar-o-trecho-cloudflare--servidor) | **Crítico** | 1–2 h |
| 2 | [Fechar a porta 8082 para a internet](#2-b-fechar-a-porta-8082) | **Crítico** | 30 min |
| 3 | [Conta admin: senha forte, 2FA, registro, CORS, rate limit](#3-g-conta-admin-2fa-cors-e-rate-limit) | **Alta** | 30 min |
| 4 | [Backups fora da VM](#4-e-backups-fora-da-vm) | **Alta** | 1 h |
| 5 | [Trocar o IP público exposto](#5-c-trocar-o-ip-público-exposto) | Média | 1 h + reconfigurar rastreadores |
| 6 | [Manter o Traccar e o Ubuntu atualizados](#6-f-atualizar-o-traccar-e-o-sistema) | Média (contínuo) | 15 min/mês |
| 7 | [Migrar do H2 para PostgreSQL](#7-d-migrar-do-h2-para-postgresql) | Alta **antes do 1º cliente pagante** | meio dia |

> **Ordem importa:** não feche a 8082 (item 2) antes de concluir o item 1, senão a Cloudflare
> perde o caminho até o servidor e o site cai. Se quiser uma proteção imediata, faça primeiro a
> versão "só IPs da Cloudflare" do item 2.

---

## 1. (a) Criptografar o trecho Cloudflare → servidor

**Por quê:** no modo SSL **"Flexível"** o cadeado do navegador só vale até a Cloudflare. Dali até
a Oracle a conexão é HTTP puro: login, senha, token de sessão e posições dos veículos passam em
texto aberto pela internet. Qualquer equipamento no caminho pode ler. Para um produto que vende
rastreamento, isso é inaceitável (e conta como falha de segurança perante a LGPD).

Escolha **uma** das opções.

### Opção A (recomendada): Cloudflare Tunnel (`cloudflared`)

O `cloudflared` roda na VM e abre uma conexão **de dentro para fora** até a Cloudflare. O tráfego
web chega por esse túnel criptografado, e **nenhuma porta web precisa ficar aberta** na VM. É grátis
no plano Free e resolve os itens 1 e 2 de uma vez.

1. Cloudflare → **Zero Trust** → **Networks** → **Tunnels** → **Create a tunnel** → tipo
   **Cloudflared** → dê um nome (ex.: `malveon-prod`).
2. Na tela de instalação escolha **Docker** e copie só o **token** (a parte depois de `--token`).
3. No servidor, em `~/rastreador-scooter`, crie/edite o `.env` (fora do git) com
   `CLOUDFLARE_TUNNEL_TOKEN=<token>` e `chmod 600 .env`.
4. Adicione o serviço `cloudflared` ao `docker-compose.yml`
   (modelo pronto em [`docker/docker-compose.prod.example.yml`](../docker/docker-compose.prod.example.yml)):

   ```yaml
   cloudflared:
     image: cloudflare/cloudflared:latest
     restart: unless-stopped
     command: tunnel --no-autoupdate run
     environment:
       TUNNEL_TOKEN: ${CLOUDFLARE_TUNNEL_TOKEN}
   ```

5. No painel do tunnel → **Public Hostname** → `SEU_DOMINIO` → Service **HTTP** →
   `traccar:8082` (nome do serviço no compose; se o Traccar não estiver no mesmo compose, use
   `host.docker.internal:8082` ou `localhost:8082` com `network_mode: host`).
   Se já existir um registro DNS `A` para o domínio, apague-o antes (o tunnel cria um `CNAME`).
6. Cloudflare → **Rules** → **Origin Rules**: **remova** a regra que mandava para a porta 8082
   (o tunnel não usa mais).
7. `docker compose up -d` e teste o site, o login e o mapa ao vivo (WebSocket funciona pelo tunnel).
8. Siga para o item 2 e feche a 8082.

### Opção B: Full (strict) + Origin Certificate + reverse proxy (Caddy) na 443

1. Cloudflare → **SSL/TLS** → **Origin Server** → **Create Certificate** (RSA, validade 15 anos,
   hostnames `SEU_DOMINIO` e `*.SEU_DOMINIO`). Salve no servidor como
   `~/rastreador-scooter/certs/origin.pem` e `origin-key.pem` (`chmod 600` na chave).
2. Adicione o Caddy ao compose:

   ```yaml
   caddy:
     image: caddy:2
     restart: unless-stopped
     ports:
       - "443:443"
     volumes:
       - ./Caddyfile:/etc/caddy/Caddyfile:ro
       - ./certs:/etc/caddy/certs:ro
   ```

   `Caddyfile`:

   ```caddyfile
   SEU_DOMINIO {
       tls /etc/caddy/certs/origin.pem /etc/caddy/certs/origin-key.pem
       reverse_proxy traccar:8082
   }
   ```

   (O Caddy repassa WebSocket automaticamente. Com Nginx, lembre de `proxy_set_header Upgrade` e
   `Connection "upgrade"` em `/api/socket`.)
3. Oracle → **Security List**: libere TCP **443** (de preferência só para os
   [IPs da Cloudflare](https://www.cloudflare.com/ips/)). No Ubuntu da Oracle, libere também no iptables
   (veja o item 2).
4. Cloudflare → **SSL/TLS** → modo **Full (strict)**. Remova a Origin Rule da porta 8082.
5. Opcional e recomendado: **SSL/TLS → Origin Server → Authenticated Origin Pulls**, para o
   servidor só aceitar conexões vindas da Cloudflare.

---

## 2. (b) Fechar a porta 8082

**Por quê:** com a 8082 aberta, quem descobre o IP fala direto com o Traccar, **pulando a
Cloudflare**: sem HTTPS, sem WAF, sem limite de tentativas de senha, e com o IP de origem à mostra.
Só as portas dos rastreadores precisam ficar abertas para a internet.

Portas que devem ficar abertas no final:

| Porta | Para quê | Origem permitida |
|------:|----------|------------------|
| 22    | SSH | **Só o seu IP** (ou use o tunnel/Bastion da Oracle) |
| 5023  | GT06 (rastreador 4G) | Qualquer (o chip M2M não tem IP fixo) |
| 5055  | OsmAnd (app/testes) | Qualquer, ou feche se não usar |
| 443   | Só se usar a Opção B | IPs da Cloudflare |

### Passo 1: Security List da Oracle (o firewall "de fora")

Oracle Cloud → **Networking** → **Virtual Cloud Networks** → sua VCN → **Security Lists** (ou o
**Network Security Group** da instância) → **Ingress Rules**: apague a regra da TCP **8082**.
Se ainda estiver na fase de transição (item 1 não concluído), em vez de apagar, troque a origem
`0.0.0.0/0` por uma regra para cada faixa IPv4 da Cloudflare (lista em
<https://www.cloudflare.com/ips-v4>).

### Passo 2: Docker publica portas por cima do firewall do Ubuntu

**Pegadinha importante:** portas publicadas pelo Docker (`ports: - "8082:8082"`) **não passam
pelas regras INPUT do iptables nem pelo ufw**. O Docker cria as próprias regras. Por isso, bloquear a
8082 no ufw não adianta. A correção certa é publicar a porta só no localhost:

```yaml
    ports:
      - "127.0.0.1:8082:8082"   # web/API: só acessível de dentro da VM (tunnel/Caddy)
      - "5023:5023"
      - "5055:5055"
```

```bash
cd ~/rastreador-scooter && docker compose up -d
```

### Passo 3: iptables do Ubuntu da Oracle

As imagens Ubuntu da Oracle vêm com regras em `/etc/iptables/rules.v4` (não use ufw junto, para não
misturar). Se você adicionou uma regra para a 8082, remova:

```bash
sudo iptables -L INPUT -n --line-numbers      # ache o número da linha da 8082
sudo iptables -D INPUT <numero>
sudo netfilter-persistent save
```

### Conferir de fora

De outra rede (ex.: 4G do celular, ou um serviço de port check), teste `http://SEU_IP:8082`:
deve dar timeout. O site pelo domínio deve continuar funcionando.

---

## 3. (g) Conta admin, 2FA, CORS e rate limit

**Por quê:** a conta admin enxerga e controla todos os veículos de todos os clientes. Uma senha
fraca vazada = todos os clientes expostos.

- **Senha forte e única** para o admin (gerenciador de senhas, 20+ caracteres). Não use o admin no
  dia a dia: crie um usuário comum para você.
- **2FA (TOTP):** Configurações → **Servidor** → habilite a autenticação em dois fatores (TOTP) e,
  se quiser, torne-a obrigatória. Depois, na sua conta, gere a chave e leia o QR code num app
  autenticador. Teste o login antes de sair da sessão atual.
- **Registro público desligado:** Configurações → Servidor → desmarque **Registro**. Clientes
  são criados por você (ou pelo sistema de cobrança, veja o [roadmap](ROADMAP-SAAS.md)).
- **`web.origin` (CORS):** limite quais sites podem chamar a API pelo navegador. No `traccar.xml`
  (ou variável `WEB_ORIGIN` com `CONFIG_USE_ENVIRONMENT_VARIABLES=true`):

  ```xml
  <entry key='web.origin'>https://SEU_DOMINIO</entry>
  ```

- **`database.registerUnknown`** deve estar **desligado** em produção (senão qualquer um que
  mandar dados para a 5023/5055 cria dispositivos no seu banco).
- **Rate limit no login (Cloudflare):** **Security** → **WAF** → **Rate limiting rules** → regra
  para `URI Path equals /api/session` **e** `Request Method equals POST`, por IP, ~5 requisições em
  10 s → **Block**. O plano Free inclui uma regra. Isso só funciona se a 8082 estiver fechada
  (item 2), senão o atacante vai direto pelo IP.
- **SSH:** só chave (`PasswordAuthentication no` em `/etc/ssh/sshd_config`), porta 22 liberada só
  para o seu IP na Security List.

---

## 4. (e) Backups fora da VM

**Por quê:** backup na mesma VM não protege contra o pior caso: a Oracle encerrar/recuperar a
instância Free, o disco corromper ou a conta ser suspensa. Os dados dos clientes somem junto.

1. Instale o script de backup no servidor: [`scripts/backup-db.sh`](../scripts/backup-db.sh)
   (instruções de cron no cabeçalho do arquivo). Ele faz backup consistente do H2 com rotação de 7 dias.
2. Crie um bucket **em outro provedor** (não na própria Oracle): Cloudflare R2 ou Backblaze B2
   têm cota gratuita de ~10 GB e são compatíveis com S3.
3. No servidor: `sudo apt install rclone` e `sudo rclone config` (crie um remote, ex.: `r2`).
   Use uma chave de API com permissão só naquele bucket.
4. No cron, adicione `RCLONE_REMOTE=r2:malveon-backups/traccar` antes do comando do script.
5. **Teste a restauração** uma vez por mês no Traccar local (`docker/docker-compose.dev.yml`):
   backup que nunca foi restaurado não é backup.
6. Faça backup também do `docker-compose.yml`, `traccar.xml` e `.env` (o script já inclui os dois
   primeiros; guarde o `.env` no seu gerenciador de senhas).

Depois de migrar para PostgreSQL (item 7), troque por `pg_dump`, que não exige parar o Traccar:

```bash
docker exec malveon_postgres pg_dump -U traccar -Fc traccar > ~/rastreador-scooter/backups/traccar-$(date +%F).dump
```

---

## 5. (c) Trocar o IP público exposto

**Por quê:** o IP de origem apareceu em documentação antiga (e pode estar no histórico do git e em
caches). Fechar a 8082 já tira quase todo o risco, mas um IP conhecido continua sendo alvo de
varreduras e ataques direcionados que tentam contornar a Cloudflare.

> Observação honesta: rastreadores GT06 falam TCP puro, que o proxy da Cloudflare (plano Free) não
> encaminha. Então o endereço usado pelos rastreadores **sempre** aponta para o IP real. Por isso o
> mais importante é que nesse IP só existam as portas dos rastreadores (item 2).

1. Use um **hostname só DNS** para os rastreadores, ex.: `gps.SEU_DOMINIO` com nuvem **cinza**
   (DNS only) na Cloudflare. Assim, nas próximas trocas de IP basta mudar o DNS, sem mexer em cada
   aparelho.
2. Oracle → **Networking** → **IP Management** → **Reserved Public IPs** → **Reserve** um novo IP.
3. Instância → **Attached VNICs** → VNIC → **IPv4 Addresses** → editar o IP privado → trocar o IP
   público para o novo reservado.
4. Atualize `gps.SEU_DOMINIO` para o novo IP (se não estiver usando tunnel, atualize também o
   registro do site).
5. Reconfigure cada rastreador para usar o **domínio** (normalmente por SMS, algo como
   `SERVER,1,gps.SEU_DOMINIO,5023,0#`; confira o manual do seu modelo).
6. Quando todos estiverem reportando, libere o IP antigo.
7. Opcional: limpe o IP do histórico do git (`git filter-repo --replace-text`). Isso não desfaz o
   vazamento, mas evita que alguém o encontre fácil no portfólio.

---

## 6. (f) Atualizar o Traccar e o sistema

**Por quê:** falhas de segurança são corrigidas nas versões novas. Servidor parado no tempo
acumula vulnerabilidades conhecidas e públicas.

- Acompanhe os lançamentos: GitHub `traccar/traccar` → **Watch** → **Custom** → **Releases**.
- Fixe a versão no compose (ex.: `traccar/traccar:6.18`) para atualizar quando você decidir, e não
  numa reinicialização qualquer.
- Para atualizar: rode o backup, depois
  `docker compose pull && docker compose up -d && docker compose logs -f traccar`.
- Este front-end é um fork do `traccar-web`: antes de subir de versão maior do servidor, teste o
  front no Traccar local com a mesma versão (troque a tag em `docker/docker-compose.dev.yml`).
- Ubuntu: `sudo apt install unattended-upgrades` e
  `sudo dpkg-reconfigure -plow unattended-upgrades` para patches de segurança automáticos.

---

## 7. (d) Migrar do H2 para PostgreSQL

**Por quê:** o H2 é um banco embutido num único arquivo, ótimo para testes. Em produção: um
desligamento brusco ou disco cheio pode corromper o arquivo inteiro, não há backup sem parar o
serviço (ou sem configuração extra) e ele aguenta mal muitos dispositivos enviando posições ao mesmo
tempo. A própria documentação do Traccar recomenda um banco de verdade (MySQL/PostgreSQL) para
produção. É bem mais fácil migrar agora, com poucos dispositivos, do que com clientes pagantes.

Modelo pronto: [`docker/docker-compose.prod.example.yml`](../docker/docker-compose.prod.example.yml)
(Traccar + PostgreSQL + cloudflared, senha vinda do `.env`).
Documentação oficial: <https://www.traccar.org/postgresql/> e <https://www.traccar.org/docker/>.

Plano de migração (com poucos dispositivos, recriar é mais seguro do que converter o banco):

1. **Backup** do H2 (`scripts/backup-db.sh`) e anote/exporte o que precisa ser recriado: usuários,
   dispositivos (nome + identificador/IMEI), cercas, notificações, grupos. Dá para salvar em JSON
   pela API (`GET /api/devices`, `/api/geofences`, `/api/notifications`, `/api/users`) com o seu
   usuário admin.
2. **Ensaie no Traccar local:** suba o compose de exemplo na sua máquina com uma senha de teste e
   confira se o front funciona apontando `TRACCAR_URL` para ele.
3. No servidor, numa janela de manutenção: pare o Traccar, troque o compose, crie o `.env` com
   `POSTGRES_PASSWORD` e suba. O Traccar cria as tabelas sozinho num banco vazio.
4. Crie o admin (o primeiro usuário registrado vira admin), desligue o registro e recrie
   dispositivos **com o mesmo identificador**: o rastreador continua mandando com o mesmo IMEI e volta
   a aparecer sem reconfigurar nada. Recrie cercas (`POST /api/geofences` com o JSON exportado) e
   notificações.
5. Guarde o backup do H2: o histórico antigo de posições pode ser consultado subindo esse backup no
   Traccar local, se alguém pedir.
6. Troque o backup diário para `pg_dump` (item 4).

Converter o histórico do H2 para Postgres é possível (exportando SQL com o comando `SCRIPT` do H2 e
adaptando os tipos), mas é trabalhoso e frágil; só vale se o histórico antigo for realmente necessário.

---

## Referências

- Cloudflare Tunnel: <https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/>
- Modos SSL da Cloudflare: <https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/>
- Faixas de IP da Cloudflare: <https://www.cloudflare.com/ips/>
- Docker e firewall (DOCKER-USER): <https://docs.docker.com/engine/network/packet-filtering-firewalls/>
- Arquivo de configuração do Traccar: <https://www.traccar.org/configuration-file/>
