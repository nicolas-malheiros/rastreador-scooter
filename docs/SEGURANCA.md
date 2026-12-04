# Segurança da infraestrutura Malveon

Checklist priorizado para a produção. Cada item explica **o porquê** em linguagem simples e traz
**passos concretos**. Os comandos são exemplos: troque `SEU_DOMINIO`, `SEU_IP` etc. pelos valores
reais **só no servidor**, nunca neste repositório.

## Decisões atuais do projeto

- **O IP público da VM continua o mesmo.** O rastreador físico está configurado nele, e o IP já é
  conhecido. Por isso a defesa não é esconder o IP, e sim garantir que **nesse IP só as portas dos
  rastreadores (5023/5055) respondam para a internet**. Fechar a 8082 é justamente o que impede
  alguém de contornar a Cloudflare.
- **O banco continua H2 por enquanto** (testes e uso próprio), com backup diário pelo
  [`scripts/backup-db.sh`](../scripts/backup-db.sh). A migração para PostgreSQL + backup fora da VM é
  um **marco obrigatório antes do primeiro cliente pagante** (item 6), não uma tarefa imediata.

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

## Onde queremos chegar

```mermaid
flowchart LR
    U["Usuário<br/>(navegador/PWA)"] -- "HTTPS" --> CF["Cloudflare"]
    CF -- "Tunnel criptografado<br/>(conexão de saída da VM)" --> VM["VM Oracle<br/>Traccar :8082 só em 127.0.0.1"]
    X["Quem sabe o IP"] -- "8082 fechada<br/>(timeout)" --x VM
    R["Rastreador 4G"] -- "TCP :5023 / :5055<br/>(únicas portas abertas)" --> VM
```

## Checklist em ordem de prioridade

| # | Item | Quando | Esforço |
|---|------|--------|---------|
| 1 | [Criptografar Cloudflare → servidor (Tunnel ou Full strict)](#1-a-criptografar-o-trecho-cloudflare--servidor) | **Agora (crítico)** | 1–2 h |
| 2 | [Fechar o acesso público à porta 8082](#2-b-fechar-o-acesso-público-à-porta-8082) | **Agora (crítico)** | 30 min |
| 3 | [Conta admin: senha forte, 2FA, registro, CORS, rate limit](#3-g-conta-admin-2fa-cors-e-rate-limit) | Agora | 30 min |
| 4 | [Backup diário do H2 (local)](#4-backup-diário-do-h2-enquanto-ele-for-o-banco) | Agora | 15 min |
| 5 | [Manter o Traccar e o Ubuntu atualizados](#5-f-atualizar-o-traccar-e-o-sistema) | Contínuo | 15 min/mês |
| 6 | [**Marco:** PostgreSQL + backup fora da VM](#6-marco-obrigatório-antes-de-clientes-pagantes-postgresql--backup-fora-da-vm) | **Antes do 1º cliente pagante** | meio dia |

> **Ordem importa:** não feche a 8082 por completo (item 2) antes de concluir o item 1, senão a
> Cloudflare perde o caminho até o servidor e o site cai. Para uma proteção imediata, aplique antes a
> variante "8082 liberada só para os IPs da Cloudflare" do item 2.

---

## 1. (a) Criptografar o trecho Cloudflare → servidor

**Por quê:** no modo SSL **"Flexível"** o cadeado do navegador só vale até a Cloudflare. Dali até
a Oracle a conexão é HTTP puro: login, senha, token de sessão e posições dos veículos passam em
texto aberto pela internet. Qualquer equipamento no caminho pode ler. Para um produto que vende
rastreamento, isso é inaceitável (e conta como falha de segurança perante a LGPD).

Escolha **uma** das opções.

### Opção A (recomendada): Cloudflare Tunnel (`cloudflared`)

O `cloudflared` roda na VM e abre uma conexão **de dentro para fora** até a Cloudflare. O tráfego
web chega por esse túnel criptografado, e **nenhuma porta web precisa ficar aberta** na VM: nem 8082,
nem 443. É grátis no plano Free e resolve os itens 1 e 2 de uma vez.

1. Cloudflare → **Zero Trust** → **Networks** → **Tunnels** → **Create a tunnel** → tipo
   **Cloudflared** → dê um nome (ex.: `malveon-prod`).
2. Na tela de instalação escolha **Docker** e copie só o **token** (a parte depois de `--token`).
3. No servidor, em `~/rastreador-scooter`, crie/edite o `.env` (fora do git) com
   `CLOUDFLARE_TUNNEL_TOKEN=<token>` e `chmod 600 .env`.
4. Adicione o serviço `cloudflared` ao `docker-compose.yml` atual (o Traccar continua com H2):

   ```yaml
   cloudflared:
     image: cloudflare/cloudflared:latest
     restart: unless-stopped
     command: tunnel --no-autoupdate run
     environment:
       TUNNEL_TOKEN: ${CLOUDFLARE_TUNNEL_TOKEN}
   ```

5. No painel do tunnel → **Public Hostname** → `SEU_DOMINIO` → Service **HTTP** →
   `traccar:8082` (nome do serviço do Traccar no compose; o `cloudflared` precisa estar no mesmo
   compose/rede). Se já existir um registro DNS `A` para o domínio, apague-o antes (o tunnel cria um
   `CNAME`).
6. Cloudflare → **Rules** → **Origin Rules**: **remova** a regra que mandava para a porta 8082.
7. `docker compose up -d` e teste o site, o login e o mapa ao vivo (WebSocket funciona pelo tunnel).
8. Siga para o item 2 e feche a 8082 por completo.

### Opção B: SSL Full (strict) + Origin Certificate + reverse proxy (Caddy)

Aqui ainda existe uma porta web aberta (a 443), mas **liberada só para os IPs da Cloudflare**.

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
3. Oracle → **Security List**: libere TCP **443 apenas para cada faixa IPv4 da Cloudflare**
   (<https://www.cloudflare.com/ips-v4>), nunca `0.0.0.0/0`. Como o Caddy roda em Docker, é o Security
   List (ou a chain `DOCKER-USER`) que filtra de verdade; veja a pegadinha no item 2.
4. Cloudflare → **SSL/TLS** → modo **Full (strict)**. Remova a Origin Rule da porta 8082.
5. Opcional e recomendado: **SSL/TLS → Origin Server → Authenticated Origin Pulls**, para o
   servidor só aceitar conexões vindas da Cloudflare.
6. A 8082 deixa de ser usada de fora: publique-a só em `127.0.0.1` (item 2).

---

## 2. (b) Fechar o acesso público à porta 8082

**Por quê:** o IP do servidor é conhecido (e vai continuar o mesmo, porque o rastreador aponta para
ele). Com a 8082 aberta, quem tem o IP fala direto com o Traccar, **pulando a Cloudflare**: sem
HTTPS, sem WAF, sem limite de tentativas de senha. Fechar a 8082 é o que faz a Cloudflare ser o
**único** caminho até a interface web. As portas dos rastreadores continuam abertas, porque o
protocolo GT06 é TCP puro e o proxy da Cloudflare (plano Free) não o encaminha.

Portas que devem ficar abertas no final:

| Porta | Para quê | Origem permitida |
|------:|----------|------------------|
| 22    | SSH | **Só o seu IP** |
| 5023  | GT06 (rastreador 4G) | Qualquer (o chip M2M não tem IP fixo) |
| 5055  | OsmAnd (app/testes) | Qualquer, ou feche se não usar |
| 443   | Só se usar a Opção B | Só IPs da Cloudflare |
| 8082  | **Fechada** para a internet (com Tunnel ou Caddy) | Ninguém de fora |

### Passo 1: Security List da Oracle (o firewall "de fora")

Oracle Cloud → **Networking** → **Virtual Cloud Networks** → sua VCN → **Security Lists** (ou o
**Network Security Group** da instância) → **Ingress Rules**:

- **Transição (antes do item 1):** troque a regra da TCP 8082 com origem `0.0.0.0/0` por uma regra
  para cada faixa IPv4 da Cloudflare (<https://www.cloudflare.com/ips-v4>). O site continua
  funcionando pela Cloudflare e o acesso direto pelo IP para de responder.
- **Final (depois do item 1):** apague a regra da 8082. Com Tunnel, não há regra web nenhuma; com a
  Opção B, só a 443 para os IPs da Cloudflare.
- Restrinja a 22 ao seu IP e mantenha 5023 (e 5055, se usar) abertas.

### Passo 2: Docker publica portas por cima do firewall do Ubuntu

**Pegadinha importante:** portas publicadas pelo Docker (`ports: - "8082:8082"`) **não passam
pelas regras INPUT do iptables nem pelo ufw**. O Docker cria as próprias regras. Por isso, bloquear a
8082 no ufw não adianta sozinho. A correção certa é publicar a porta só no localhost:

```yaml
    ports:
      - "127.0.0.1:8082:8082"   # web/API: só acessível de dentro da VM (tunnel/Caddy)
      - "5023:5023"
      - "5055:5055"
```

```bash
cd ~/rastreador-scooter && docker compose up -d
```

Se precisar filtrar uma porta publicada pelo Docker por IP de origem dentro da VM, use a chain
`DOCKER-USER` do iptables (o Security List da Oracle já resolve isso para a maioria dos casos).

### Passo 3: iptables/ufw do Ubuntu

As imagens Ubuntu da Oracle vêm com regras em `/etc/iptables/rules.v4` (não ative o ufw junto, para
não misturar os dois). Se você adicionou uma regra para a 8082, remova:

```bash
sudo iptables -L INPUT -n --line-numbers      # ache o número da linha da 8082
sudo iptables -D INPUT <numero>
sudo netfilter-persistent save
```

Se o seu servidor usa ufw em vez das regras da Oracle: `sudo ufw delete allow 8082/tcp` e confira
com `sudo ufw status`. Mantenha `5023/tcp` e `5055/tcp` liberadas.

### Conferir de fora

De outra rede (ex.: 4G do celular, ou um serviço de port check), teste `http://SEU_IP:8082`:
deve dar timeout. O site pelo domínio deve continuar funcionando, e o rastreador deve continuar
reportando (confira a última posição no app).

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
- **`web.origin` (CORS):** limite quais sites podem chamar a API pelo navegador. No `traccar.xml`:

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
  para o seu IP no Security List.

---

## 4. Backup diário do H2 (enquanto ele for o banco)

**Por quê:** o H2 guarda tudo num único arquivo. Um desligamento brusco ou disco cheio pode
corrompê-lo, e sem backup o histórico some.

- Instale [`scripts/backup-db.sh`](../scripts/backup-db.sh) no servidor e agende no cron do root
  (instruções no cabeçalho do script). Ele para o Traccar por alguns segundos, copia a pasta `data/`
  de forma consistente e mantém 7 dias de backups.
- Copiar o `.mv.db` com o Traccar rodando **não** é seguro: a cópia pode sair corrompida.
- Já é possível mandar o backup para fora da VM agora (variável `RCLONE_REMOTE`, veja o item 6),
  mas isso só vira **obrigatório** no marco do item 6.
- Teste uma restauração no [Traccar local](DESENVOLVIMENTO.md) pelo menos uma vez.

---

## 5. (f) Atualizar o Traccar e o sistema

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

## 6. Marco obrigatório antes de clientes pagantes: PostgreSQL + backup fora da VM

> **Gate:** nenhum cliente pagante entra enquanto os dois itens abaixo não estiverem concluídos e
> testados. Até lá, o H2 com o `backup-db.sh` (item 4) atende os testes e o uso próprio.
> Este marco também aparece no [roadmap do SaaS](ROADMAP-SAAS.md#marco-obrigatório-antes-do-primeiro-cliente-pagante).

### 6.1 (d) Migrar do H2 para PostgreSQL

**Por quê:** o H2 é um banco embutido num único arquivo, ótimo para testes. Com clientes: um
desligamento brusco ou disco cheio pode corromper o arquivo inteiro, o backup exige parar o serviço
e ele aguenta mal muitos dispositivos enviando posições ao mesmo tempo. A própria documentação do
Traccar recomenda um banco de verdade (MySQL/PostgreSQL) para produção. Migrar com poucos
dispositivos é bem mais simples do que com clientes pagantes.

Modelo pronto: [`docker/docker-compose.prod.example.yml`](../docker/docker-compose.prod.example.yml)
(Traccar + PostgreSQL + cloudflared, senha vinda do `.env`).
Documentação oficial: <https://www.traccar.org/postgresql/> e <https://www.traccar.org/docker/>.

Plano de migração (com poucos dispositivos, recriar é mais seguro do que converter o banco):

1. **Backup** do H2 (`scripts/backup-db.sh`) e exporte o que precisa ser recriado: usuários,
   dispositivos (nome + identificador/IMEI), cercas, notificações, grupos. Dá para salvar em JSON
   pela API (`GET /api/devices`, `/api/geofences`, `/api/notifications`, `/api/users`) com o seu
   usuário admin.
2. **Ensaie no Traccar local:** suba o compose de exemplo na sua máquina com uma senha de teste e
   confira se o front funciona apontando `TRACCAR_URL` para ele.
3. No servidor, numa janela de manutenção: pare o Traccar, troque o compose, crie o `.env` com
   `POSTGRES_PASSWORD` e suba. O Traccar cria as tabelas sozinho num banco vazio.
4. Crie o admin (o primeiro usuário registrado vira admin), desligue o registro e recrie
   dispositivos **com o mesmo identificador**: o rastreador continua mandando com o mesmo IMEI para o
   **mesmo IP** e volta a aparecer sem reconfigurar nada. Recrie cercas (`POST /api/geofences` com o
   JSON exportado) e notificações.
5. Guarde o backup do H2: o histórico antigo de posições pode ser consultado subindo esse backup no
   Traccar local, se alguém pedir.

Converter o histórico do H2 para Postgres é possível (exportando SQL com o comando `SCRIPT` do H2 e
adaptando os tipos), mas é trabalhoso e frágil; só vale se o histórico antigo for realmente necessário.

### 6.2 (e) Backup fora da VM

**Por quê:** backup na mesma VM não protege contra o pior caso: a Oracle encerrar/recuperar a
instância Free, o disco corromper ou a conta ser suspensa. Os dados dos clientes somem junto.

1. Crie um bucket **em outro provedor** (não na própria Oracle): Cloudflare R2 ou Backblaze B2
   têm cota gratuita de ~10 GB e são compatíveis com S3.
2. No servidor: `sudo apt install rclone` e `sudo rclone config` (crie um remote, ex.: `r2`).
   Use uma chave de API com permissão só naquele bucket.
3. Com PostgreSQL, o backup diário passa a ser `pg_dump`, que não exige parar o Traccar:

   ```bash
   docker exec malveon_postgres pg_dump -U traccar -Fc traccar > ~/rastreador-scooter/backups/traccar-$(date +%F).dump
   rclone copy ~/rastreador-scooter/backups r2:malveon-backups/traccar --include 'traccar-*.dump' --max-age 2d
   ```

   (Enquanto ainda estiver no H2, o mesmo resultado sai do `backup-db.sh` com
   `RCLONE_REMOTE=r2:malveon-backups/traccar` no cron.)
4. Guarde também o `docker-compose.yml`, o `traccar.xml` e o `.env` (este último no seu gerenciador
   de senhas).
5. **Teste a restauração** uma vez por mês no Traccar local: backup que nunca foi restaurado não é
   backup.

### Critério de pronto do marco

- [ ] Traccar de produção rodando com PostgreSQL; H2 desligado e arquivado.
- [ ] Backup diário automático **fora da VM**, com rotação.
- [ ] Uma restauração completa testada a partir do backup externo.
- [ ] Itens 1 a 3 deste checklist concluídos.

---

## Referências

- Cloudflare Tunnel: <https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/>
- Modos SSL da Cloudflare: <https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/>
- Faixas de IP da Cloudflare: <https://www.cloudflare.com/ips/>
- Docker e firewall (DOCKER-USER): <https://docs.docker.com/engine/network/packet-filtering-firewalls/>
- Arquivo de configuração do Traccar: <https://www.traccar.org/configuration-file/>
