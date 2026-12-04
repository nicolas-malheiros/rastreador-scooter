# Comandos de bloqueio (Bloquear / Desbloquear)

O painel **Minha scooter** (`src/main/VehicleSheet.jsx`) mostra os botões **Bloquear** e
**Desbloquear** quando o servidor Traccar informa que o rastreador aceita esses comandos.
Este documento explica de onde vem essa informação, o que cada porta/protocolo suporta e o
que fazer quando os botões não aparecem.

## Como o painel decide se mostra os botões

Ao abrir o painel de um dispositivo, o app faz duas consultas (só leitura):

1. `GET /api/commands/send?deviceId=<id>` → comandos **salvos** ligados ao dispositivo.
2. `GET /api/commands/types?deviceId=<id>` → **tipos** de comando que o protocolo do
   dispositivo aceita (pulada para usuários com a restrição "Limitar comandos").

A ordem de preferência para cada botão é:

| Botão       | 1º: comando salvo do tipo | 2º: comando salvo `custom` cuja descrição começa com | 3º: tipo suportado pelo protocolo |
|-------------|---------------------------|------------------------------------------------------|-----------------------------------|
| Bloquear    | `engineStop`              | `Bloquear` ou `Lock`                                 | `engineStop`                      |
| Desbloquear | `engineResume`            | `Desbloquear` ou `Unlock`                            | `engineResume`                    |

Se nada for encontrado, o painel mostra "Bloqueio remoto não disponível para este
rastreador". Usuários **somente leitura** não veem os botões.

O envio é sempre `POST /api/commands/send` com confirmação obrigatória. Se a scooter estiver
em movimento (velocidade > 0), o diálogo exige marcar "Entendo o risco" antes de bloquear.
A resposta `200` significa que o comando foi entregue ao rastreador; `202` significa que o
rastreador está offline e o comando ficou **na fila** até ele se conectar.

## O que cada porta suporta

| Porta | Protocolo no Traccar | Bloqueio remoto? |
|-------|----------------------|------------------|
| 5023  | **GT06**             | **Sim**: `engineStop`, `engineResume` e `custom` |
| 5055  | **OsmAnd** (HTTP)    | **Não**: o protocolo só recebe posições, o servidor não tem como enviar comandos ao aparelho |

O protocolo de cada dispositivo é o da **última posição recebida** (aparece como
`protocol` na posição). Por isso:

- Um rastreador que ainda não enviou nenhuma posição pode não listar os comandos.
- Se o rastreador 4G estiver configurado para reportar pela porta **5055 (OsmAnd)**, o
  bloqueio não funciona. Reconfigure-o para a porta **5023 (GT06)**, normalmente por SMS
  (por exemplo `SERVER,0,<ip-ou-dominio>,5023,0#`; confira o manual do modelo).

### O que o Traccar envia no GT06

No GT06, o Traccar converte os tipos em texto de comando para o rastreador:

| Tipo           | Padrão     | Modo alternativo (`gt06.alternative`) | Modelo `G109` |
|----------------|------------|---------------------------------------|---------------|
| `engineStop`   | `Relay,1#` | `DYD,<senha>#`                        | `DYD#`        |
| `engineResume` | `Relay,0#` | `HFYD,<senha>#`                       | `HFYD#`       |

`<senha>` vem do atributo `devicePassword` do dispositivo (padrão `123456`). Muitos clones
GT06 vendidos para patinetes e scooters usam `DYD`/`HFYD`. Se o padrão `Relay` não fizer
efeito, ative o modo alternativo: adicione o atributo `gt06.alternative = true` ao
dispositivo (ou ao grupo, ou `<entry key='gt06.alternative'>true</entry>` no `traccar.xml`
para valer para todos).

> Teste sempre com a scooter **parada e em local seguro**. Alguns rastreadores só cortam o
> relé quando a velocidade é baixa; outros cortam na hora.

## Quando o tipo não aparece: cadastrar o comando manualmente

Se o modelo usa um texto diferente (`Relay`/`DYD` não funcionam), crie comandos salvos do
tipo **Personalizado** (`custom`), que o GT06 repassa ao rastreador sem alterar:

1. Entre como administrador e abra **Configurações → Comandos → +**.
2. Crie o comando de bloqueio:
   - **Descrição**: `Bloquear` (precisa **começar** com "Bloquear" para o painel reconhecer)
   - **Tipo**: `Personalizado`
   - **Dados**: o texto do manual do rastreador, por exemplo `DYD,123456#` ou `Relay,1#`
3. Crie o comando de desbloqueio:
   - **Descrição**: `Desbloquear`
   - **Tipo**: `Personalizado`
   - **Dados**: por exemplo `HFYD,123456#` ou `Relay,0#`
4. Ligue os dois comandos ao dispositivo (ou ao grupo): **Configurações → Dispositivos →
   (dispositivo) → Conexões → Comandos salvos**.
5. Reabra o painel **Minha scooter**: os botões passam a usar esses comandos.

Também dá para salvar comandos dos tipos `Desligar Motor` (`engineStop`) e `Religar Motor`
(`engineResume`). O painel prefere comandos salvos, e isso permite que usuários com a
restrição **Limitar comandos** bloqueiem a scooter, já que eles só podem enviar comandos
salvos.

## Diagnóstico rápido

| Sintoma | Causa provável |
|---------|----------------|
| "Bloqueio remoto não disponível" | Dispositivo reportando pela 5055 (OsmAnd), sem posição ainda, ou protocolo sem `engineStop` e sem comando salvo |
| "Comando na fila" e nada acontece | Rastreador offline; o comando é entregue quando ele reconectar |
| "Comando enviado", mas a scooter não bloqueia | Texto errado para o modelo: teste `gt06.alternative` ou um comando `custom` com o texto do manual |
| Erro "not supported" | O tipo não existe no protocolo atual; use um comando salvo `custom` |
