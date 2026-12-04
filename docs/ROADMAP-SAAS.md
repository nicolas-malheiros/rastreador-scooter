# Roadmap: da Malveon pessoal ao SaaS de rastreamento

Objetivo: vender rastreadores com assinatura mensal, em que o cliente acessa o app Malveon
(PWA) para ver os veículos dele. Este documento lista os próximos passos **técnicos** e de
**negócio**, em ordem. Valores de custo são **estimativas para planejamento**: confirme as tabelas
atuais de cada fornecedor antes de fixar preços.

> Este não é um aconselhamento jurídico ou contábil. Para contrato, LGPD e impostos, valide com
> advogado e contador. O custo é pequeno perto do risco.

## Visão geral das etapas

```mermaid
flowchart LR
    F0["Fase 0<br/>base segura<br/>(H2, uso próprio)"] --> F1["Fases 1–4<br/>contas, cobrança,<br/>jurídico, suporte<br/>(testes no H2)"]
    F1 --> GATE{{"MARCO<br/>PostgreSQL +<br/>backup fora da VM"}}
    GATE --> VENDA["1º cliente<br/>pagante"]
    VENDA --> F5["Fase 5<br/>crescimento"]
```

## Fase 0: base segura (agora, ainda com H2)

- [ ] Itens 1 a 5 de [SEGURANCA.md](SEGURANCA.md): Cloudflare Tunnel (ou Full strict), 8082 fechada
      para a internet (o IP atual é mantido; só 5023/5055 abertas para o rastreador), 2FA no admin,
      backup diário do H2 com `scripts/backup-db.sh`, atualizações.
- [ ] O banco **continua H2** nesta fase (testes e uso próprio). A troca para PostgreSQL é o
      [marco obrigatório](#marco-obrigatório-antes-do-primeiro-cliente-pagante) antes de vender.
- [ ] Ambiente de testes separado (o [Traccar local](DESENVOLVIMENTO.md) já resolve para desenvolvimento).
- [ ] Monitoramento simples: UptimeRobot / Better Stack (grátis) checando o site e a porta 5023,
      com alerta no celular.

## Fase 1: modelo de contas no Traccar

O Traccar já tem quase tudo que um SaaS pequeno precisa:

| Conceito do negócio | Recurso do Traccar |
|---------------------|--------------------|
| Cliente | Usuário comum, com os dispositivos dele vinculados |
| Revendedor/parceiro (futuro) | Usuário com permissão de **gerente** (`userLimit` > 0), que gerencia os próprios clientes |
| Plano (nº de veículos) | `deviceLimit` do usuário |
| Assinatura em dia / vencida | `expirationTime` (Traccar recusa login após a data) e `disabled` |
| Dados do plano | `attributes` do usuário: `plan`, `planPrice`, `billingCycle`, `lastPaymentAt` (o front de administração em `src/admin/` já usa esses campos) |

Limites descobertos: um gerente não altera `deviceLimit` e não pode dar a um cliente uma
`expirationTime` maior que a dele. Por isso a automação de cobrança deve usar um **usuário de serviço
administrador** (com token próprio), e não um gerente.

## Fase 2: cobrança recorrente automática

### Escolha do gateway

| | Asaas | Mercado Pago |
|---|---|---|
| Assinatura recorrente | Sim (PIX, boleto, cartão) | Sim (cartão; PIX/boleto via cobranças avulsas) |
| Webhook | Sim, com token de autenticação configurável | Sim, com assinatura `x-signature` (HMAC) |
| Público | Pequenas empresas B2B/B2C, emite NFS-e integrada | Muito conhecido pelo consumidor final |
| Sandbox | Sim | Sim |

Recomendação para começar: **Asaas**, pela assinatura com PIX/boleto e pela emissão de nota fiscal
integrada. Confira as taxas atuais por PIX, boleto e cartão e embuta no preço.

### Arquitetura: microserviço de webhook

```mermaid
sequenceDiagram
    participant C as Cliente
    participant G as Asaas / Mercado Pago
    participant W as malveon-billing<br/>(microserviço)
    participant T as Traccar API
    C->>G: Paga PIX/boleto/cartão
    G->>W: POST /webhooks/asaas (PAYMENT_CONFIRMED)
    W->>W: valida token/assinatura + idempotência (id do evento)
    W->>T: GET /api/users/{id}
    W->>T: PUT /api/users/{id} (expirationTime = vencimento + carência, disabled=false, attributes.lastPaymentAt)
    G->>W: POST /webhooks/asaas (PAYMENT_OVERDUE)
    W->>T: PUT /api/users/{id} (após carência: disabled=true)
```

Requisitos do microserviço (`malveon-billing`, Node ou Python, ~200 linhas):

1. **Container no mesmo compose**, sem porta pública: exposto só pelo Cloudflare Tunnel num caminho
   ou subdomínio próprio (ex.: `billing.SEU_DOMINIO/webhooks/asaas`).
2. **Autenticar todo webhook** (token do Asaas no header ou HMAC do Mercado Pago). Requisição sem
   assinatura válida → 401, sem tocar no Traccar.
3. **Idempotência:** salvar o id de cada evento processado (tabela no Postgres após o marco; SQLite basta nos testes); o gateway reenvia
   eventos.
4. **Mapeamento cliente ↔ usuário Traccar:** guardar o `customerId` do gateway em
   `user.attributes.billingCustomerId` (ou numa tabela própria).
5. **Falar com o Traccar com um token de API** de um usuário de serviço admin
   (`Authorization: Bearer <token>`), guardado no `.env` do servidor, nunca no git.
   O `PUT /api/users/{id}` substitui o objeto inteiro: sempre faça `GET`, altere os campos e envie
   o objeto completo.
6. **Regras de negócio claras:** pagamento confirmado → `expirationTime` = próximo vencimento + N
   dias de carência; vencido além da carência → `disabled = true` (ou só deixar o `expirationTime`
   expirar). Reativação automática ao pagar.
7. **Log e alerta** quando algo falhar (o cliente pagou e continua bloqueado = ticket de suporte
   garantido).
8. Rotina diária de conciliação: lista assinaturas no gateway e confere com o Traccar, para cobrir
   webhooks perdidos.

### Onboarding de um cliente novo

1. Cliente assina (link de pagamento ou página de vendas) → gateway cria o customer.
2. Primeiro pagamento confirmado → microserviço cria o usuário no Traccar (ou o admin cria pelo
   front `src/admin/`), com `deviceLimit` do plano, e envia e-mail com o link de primeiro acesso.
3. Rastreador é configurado (APN do chip M2M, servidor `SEU_IP:5023`, o mesmo IP fixo da VM) e vinculado ao
   cliente pelo IMEI, antes do envio.

## Fase 3: jurídico e LGPD

**Por quê:** localização de um veículo revela onde uma pessoa mora, trabalha e circula. Pela LGPD,
isso é **dado pessoal** (identifica ou torna identificável uma pessoa), e vazamento ou uso indevido
gera multa, processo e perda de confiança.

- [ ] **Termos de Uso** e **Política de Privacidade** publicados no app (link na tela de login e no
      cadastro). Dizer quais dados são coletados (posições, horários, velocidade, dados de conta),
      para quê, por quanto tempo e com quem são compartilhados (Oracle, Cloudflare, gateway de
      pagamento, operadora do chip).
- [ ] **Papéis:** em geral o cliente é o *controlador* (decide rastrear o veículo dele, da frota ou
      de um funcionário) e a Malveon é a *operadora* (trata os dados em nome dele). Deixe isso no
      contrato, com as obrigações de cada um.
- [ ] **Contrato de prestação de serviço / termo de adesão** com: preço, fidelidade (se houver),
      comodato ou venda do aparelho, o que acontece no cancelamento (devolução do rastreador,
      exclusão dos dados), limitação de responsabilidade (rastreador não é seguro contra roubo;
      depende de cobertura celular e GPS) e SLA realista.
- [ ] **Termo de consentimento/ciência de quem é rastreado:** se o cliente rastrear um veículo usado
      por outra pessoa (funcionário, familiar), ele precisa informá-la e ter base legal. Coloque essa
      obrigação no contrato e um aceite no cadastro do dispositivo.
- [ ] **Retenção:** definir por quanto tempo guardar o histórico de posições (ex.: 6 ou 12 meses) e
      criar uma rotina que apague o que passou do prazo.
- [ ] **Direitos do titular:** canal (e-mail) para pedidos de acesso, correção e exclusão. Pequenas
      empresas podem ser dispensadas de nomear encarregado (DPO), mas precisam de um canal de contato.
- [ ] **Incidentes:** plano simples do que fazer se houver vazamento (conter, avaliar, comunicar
      clientes e, se houver risco relevante, a ANPD).
- [ ] **Direito de arrependimento** (CDC, art. 49): 7 dias para compras pela internet.
- [ ] **Equipamento homologado pela Anatel:** só revenda rastreadores com homologação (o selo/código
      Anatel). Vender rádio não homologado é irregular.
- [ ] **Empresa e nota fiscal:** CNPJ com atividade compatível (venda de equipamento + serviço de
      monitoramento/software), emissão de NF. Confirme com o contador se MEI comporta as atividades e
      o faturamento previsto.

## Fase 4: suporte e operação

- [ ] Canal de suporte oficial (WhatsApp Business + e-mail), horário de atendimento publicado.
- [ ] FAQ/base de conhecimento: "rastreador offline", "posição imprecisa", "como instalar o app
      (PWA) no iPhone/Android", "como compartilhar localização".
- [ ] Procedimento padrão de instalação (fotos, onde instalar, teste de sinal) e de troca de chip.
- [ ] Alertas operacionais: dispositivo sem comunicar há X horas → avisar o cliente antes que ele
      perceba.
- [ ] Painel interno: clientes ativos, inadimplentes, dispositivos offline (o front `src/admin/` é o
      começo).

## Marco obrigatório antes do primeiro cliente pagante

> **Gate:** as fases 1 a 4 podem ser construídas e testadas com o H2. Mas **nenhum cliente pagante
> entra** antes de todos os itens abaixo estarem concluídos. Detalhes técnicos no
> [item 6 do SEGURANCA.md](SEGURANCA.md#6-marco-obrigatório-antes-de-clientes-pagantes-postgresql--backup-fora-da-vm).

- [ ] **Banco migrado de H2 para PostgreSQL** em produção (modelo em
      `docker/docker-compose.prod.example.yml`), com dispositivos recriados pelo mesmo IMEI.
- [ ] **Backup diário automático fora da VM** (R2/B2 via `rclone`), com rotação.
- [ ] **Restauração completa testada** a partir do backup externo, no Traccar local.
- [ ] Itens 1 a 3 do [SEGURANCA.md](SEGURANCA.md) concluídos (tunnel/HTTPS, 8082 fechada, admin com 2FA).
- [ ] Termos de Uso, Política de Privacidade e contrato publicados (Fase 3).
- [ ] Fluxo de cobrança testado no sandbox do gateway, inclusive bloqueio e reativação (Fase 2).

Por que um gate e não "quando der": com H2 e backup só na VM, um único problema de disco ou de conta
na Oracle apaga o histórico de todos os clientes. Com uso próprio, o prejuízo é só seu; com clientes
pagantes, vira quebra de contrato e incidente de LGPD.

## Custos por cliente (modelo para preencher)

| Item | Tipo | Estimativa a validar | Observação |
|------|------|----------------------|------------|
| Rastreador 4G | Único por veículo | R$ 100–250 | Venda à vista, parcelado ou comodato (diluído na mensalidade) |
| Chip M2M | Mensal por veículo | R$ 8–25 | Depende do plano de dados da operadora/MVNO e do volume |
| Taxa do gateway | Por cobrança | PIX/boleto: poucos reais; cartão: % | Consultar tabela atual |
| Imposto sobre a receita | % | Depende do regime (Simples/MEI) | Contador |
| Infraestrutura | Mensal total | R$ 0 no Free Tier | Ver limites abaixo; planejar o plano B |
| Suporte e instalação | Tempo | — | O custo mais subestimado |
| Inadimplência/perdas | % | Reserve 5–10% | Aparelhos não devolvidos, chips ativos sem pagamento |

Regra prática: **mensalidade ≥ (chip + taxas + impostos + rateio de suporte) × 2**, e o hardware
pago à parte ou amortizado em até 12 meses.

## Limites do Oracle Cloud Free Tier

O Free Tier é excelente para começar, mas tem riscos para um negócio:

- **Recursos Always Free (Ampere A1):** até 4 OCPUs e 24 GB de RAM no total, ~200 GB de disco em
  bloco e cerca de 10 TB/mês de tráfego de saída. Para algumas centenas de rastreadores isso sobra.
- **Recuperação de instâncias ociosas:** a Oracle pode recuperar instâncias Always Free com uso muito
  baixo de CPU, rede e memória por 7 dias. Um Traccar com poucos dispositivos pode cair nesse critério.
- **Sem SLA e conta suscetível a suspensão:** problemas na conta podem desligar tudo.
- **Mitigação:** converter a conta para **Pay As You Go** (continua sem pagar os recursos Always Free,
  sai da regra de ociosidade e destrava suporte), backups em outro provedor (já no
  [SEGURANCA.md](SEGURANCA.md)), alerta de orçamento em R$ 1, e um **plano B documentado** (outra VPS
  pequena) com tempo de migração testado usando os backups.

## Fase 5: crescimento (depois dos primeiros clientes)

- Domínio/marca própria para revendedores (white label) usando usuários gerentes do Traccar.
- App nas lojas (o PWA atual pode ser empacotado com TWA/Capacitor quando valer a pena).
- Notificações push e por WhatsApp (o Traccar já tem notificadores; avaliar custo da API do WhatsApp).
- Métricas de negócio: MRR, churn, custo de aquisição, tickets por cliente.
- Alta disponibilidade só quando a receita justificar (banco gerenciado, segunda VM).
