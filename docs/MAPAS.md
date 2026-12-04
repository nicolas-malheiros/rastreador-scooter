# Mapas: provedores, licenças e configuração

Este documento explica de onde vêm os mapas base do Malveon, o que cada licença
permite e como deixar o produto adequado para uso comercial (SaaS).

> Termos verificados em 03/12/2026. As políticas dos provedores mudam: confira
> antes de qualquer decisão de produção ou contratação.

## Situação atual (após esta correção)

- **Padrão:** estilo *Automático (segue o tema)*. Usa o
  [OpenFreeMap](https://openfreemap.org) **Liberty** no tema claro e o
  OpenFreeMap **Dark** no tema escuro. O mapa escuro é um estilo vetorial de
  verdade: não há mais `filter: invert(...)` em CSS sobre o mapa.
- **Estilos ativos por padrão:** `openFreeMap,openFreeMapDark`
  (`DEFAULT_ACTIVE_MAP_STYLES` em `src/map/core/useMapStyles.js`).
- O botão de camadas (`MapSwitcher`) voltou ao mapa. A escolha do usuário fica
  salva no `localStorage` (`selectedMapStyle`). Se o estilo salvo deixar de
  estar ativo, o app volta para *Automático*.
- A preferência `activeMapStyles` (do usuário ou do servidor) é respeitada.
  Ela também é editável em *Configurações → Preferências → Mapa*. O padrão do
  servidor/usuário para o estilo inicial continua sendo o atributo `map`.

Para trocar o par claro/escuro do modo automático, altere `LIGHT_MAP_STYLE` e
`DARK_MAP_STYLE` em `src/map/core/useMapStyles.js`. Há também o
`openFreeMapPositron` (claro e minimalista), que pode ser ativado nas
preferências.

## O aviso "não comercial / non-commercial"

A customização anterior escondia esse aviso de duas formas: um `setInterval` de
1 s em `src/main/MainPage.jsx`, que percorria todos os `div/span/a/p` da página
(custo de CPU e bateria contínuo no celular), e um `MutationObserver` em
`index.html` que reescrevia o texto da atribuição (`.maplibregl-ctrl-attrib`).
O primeiro foi removido nesta branch. O do `index.html` pertence ao agente de
PWA e **também deve ser removido** (ver "Pendências").

**De onde vinha o texto:** não foi possível reproduzir. Nenhum provedor
configurado no código devolve esse texto:

| Fonte verificada | Atribuição real |
| --- | --- |
| OSM (`tile.openstreetmap.org`, estilo `osm` forçado pela customização) | `© OpenStreetMap contributors` (fixa no código) |
| LocationIQ (TileJSON com a chave padrão do Traccar) | `© LocationIQ © OpenStreetMap contributors` |
| OpenFreeMap (TileJSON `planet`, estilos liberty/dark/positron) | `OpenFreeMap © OpenMapTiles Data from OpenStreetMap` |

O texto também não existe em nenhum arquivo de tradução nem no código-fonte.
Os padrões do script (`Esta é uma sessão não comercial…` /
`This is a non-commercial…`) parecem um palpite da IA anterior, e não um texto
observado. As hipóteses que sobram são:

1. Alguma chave gratuita/de demonstração usada em algum momento (MapTiler e
   Stadia têm planos gratuitos **não comerciais**; LocationIQ gratuito exige
   link de crédito).
2. Um texto vindo do servidor Traccar de produção (por exemplo, o atributo
   `announcement`), que não foi consultado porque esta tarefa proíbe chamar a
   API de produção.

Se o aviso reaparecer, **não o esconda**: inspecione o elemento no navegador
(DevTools), veja de qual fonte (`source`) do estilo vem a atribuição e troque o
provedor ou contrate o plano adequado. Esconder atribuição ou aviso de licença
viola os termos de praticamente todos os provedores e pode levar ao bloqueio do
acesso.

## Por que não usar `tile.openstreetmap.org` em produção

A customização forçava o estilo `osm`, que busca tiles direto dos servidores da
OpenStreetMap Foundation. A
[política de uso de tiles](https://operations.osmfoundation.org/policies/tiles/)
diz que:

- os servidores são um recurso comunitário, sem SLA e com disponibilidade
  "best-effort";
- serviços comerciais devem estar cientes de que o acesso pode ser retirado a
  qualquer momento, e o bloqueio pode acontecer sem aviso;
- é obrigatório exibir atribuição visível, enviar Referer/User-Agent válidos e
  respeitar o cache. Download em massa, pré-carregamento e uso offline são
  proibidos.

Ou seja: para um SaaS pago, com frota rastreada o tempo todo e PWA instalado em
celulares, é um ponto único de falha que pode ser bloqueado sem aviso. O estilo
`osm` continua na lista (o Traccar o oferece), mas não está mais ativo por
padrão.

## Provedores e opções comerciais

| Opção | Uso comercial | Custo | Observações |
| --- | --- | --- | --- |
| **OpenFreeMap** (padrão) | Sim | Grátis, sem chave e sem limite de requisições | Sem SLA nem suporte. Atribuição obrigatória (o MapLibre exibe sozinho). Projeto MIT: dá para hospedar por conta própria. |
| **PMTiles próprio** | Sim (dados OSM, ODbL) | Custo de armazenamento/CDN (ex.: Cloudflare R2) | Controle total e sem dependência de terceiros. O app já registra o protocolo `pmtiles://` em `MapView.jsx`. Gere o arquivo com Planetiler/Protomaps ou baixe o build semanal do OpenFreeMap. Use um estilo compatível (ex.: OpenMapTiles/Protomaps) apontando para o seu arquivo. |
| **MapTiler Cloud** | Só no plano pago (o gratuito é para teste/não comercial e exibe logo) | A partir de ~US$ 30/mês (Flex) | Configure `mapTilerKey` no usuário ou servidor para habilitar `mapTilerBasic`/`mapTilerHybrid`. |
| **Stadia Maps** | Só no plano pago (o gratuito diz "Commercial use not allowed") | A partir de ~US$ 20/mês (Starter) | Não há estilo pré-configurado: use o "Mapa personalizado" (`mapUrl` do servidor) com a URL do estilo. |
| **LocationIQ** | Gratuito com "uso comercial limitado" (exige link "Search by LocationIQ.com"), 5.000 req/dia | Pago a partir de ~US$ 45/mês (Maps Lite) | **A chave padrão no código (`pk.0f14…`) é a chave de demonstração compartilhada do Traccar**, não do Malveon. Para usar LocationIQ, crie uma conta própria e configure `locationIqKey`. |
| CARTO (`carto`) | Com chave: até 1M tiles/mês grátis, depois plano pago (~US$ 500/mês) | — | Os termos restringem exibir o mapa "em veículo em movimento" e proíbem proxy/cache no servidor. Sem chave, o raster vem com marca d'água. Evite em rastreamento sem falar com a CARTO antes. |
| OSM (`osm`) | Desaconselhado (ver acima) | — | Só para desenvolvimento. |

### Outros estilos da lista que exigem atenção

Os estilos abaixo vêm do Traccar upstream e aparecem nas preferências, mas
**não** são adequados para um produto comercial sem contrato:

- `googleRoad`, `googleSatellite`, `googleHybrid` **sem** `googleKey`: buscam
  tiles direto de `mt*.google.com`, o que fere os termos do Google Maps. Com
  `googleKey`, usam a Map Tiles API oficial, que é paga.
- `yandexMap`, `autoNavi`, `autoNaviSatellite`, `tencentMap`: endpoints
  públicos, sem contrato de uso.
- `ordnanceSurvey`: usa a chave de demonstração do Traccar (e só cobre o Reino
  Unido).
- `bing*`: o Bing Maps for Enterprise está sendo descontinuado pela Microsoft.

Recomendação: deixe o atributo de servidor `activeMapStyles` restrito aos
provedores contratados, por exemplo `openFreeMap,openFreeMapDark` ou, com
MapTiler pago, `openFreeMap,openFreeMapDark,mapTilerHybrid`.

## Recomendação para o Malveon

1. **Agora:** OpenFreeMap (já é o padrão). É gratuito, comercial e de boa
   qualidade, mas não tem SLA.
2. **Ao crescer / para ter SLA:** hospede um PMTiles próprio em CDN
   (Cloudflare R2 + Workers combina com a infra atual). Se precisar de imagem
   de satélite, contrate o MapTiler (Flex) ou equivalente e ative só esse
   estilo extra.
3. **Nunca** esconda atribuição ou avisos de licença via CSS/JS.

## Pendências fora desta branch

- `index.html` (agente de PWA): remover o `<script>` com `MutationObserver` que
  reescreve `.maplibregl-ctrl-attrib`. Ele roda a cada mutação do DOM, ou seja,
  a cada atualização de posição, e esconde atribuição de licença.
