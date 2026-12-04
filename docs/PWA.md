# PWA da Malveon

O app web é um PWA (vite-plugin-pwa + Workbox). Manifest e service worker são gerados no `npm run build`
a partir do bloco `VitePWA` em `vite.config.js`.

## Ícones

- A fonte é `public/logo.svg` (quadrado verde `#10b981` com o "M" branco).
- Para regenerar `favicon.ico`, `pwa-*.png`, `maskable-icon-512x512.png` e `apple-touch-icon-180x180.png`:
  `npm run generate-pwa-assets` (configuração em `pwa-assets.config.js`, preset `minimal-2023`).
- O maskable e o apple-touch têm fundo verde sólido; o "M" fica dentro da safe zone de 80%.

## Testar localmente

```powershell
npm run build
npx vite preview --port 4173
```

Abra `http://localhost:4173` no Chrome → DevTools → **Application**:
- **Manifest**: sem erros, ícone maskable aparece ao marcar "Show only the minimum safe area for maskable icons".
- **Service workers**: `sw.js` ativo. Em **Cache Storage** não deve existir nada de `/api`.
- **Lighthouse** → categoria PWA/installability.

Sem backend Traccar a tela de login não entra; para manifest/SW isso basta.

## Testar a instalação no Android (Chrome)

1. Abra `https://malveon.com.br` no Chrome (precisa ser HTTPS).
2. Depois do login aparece o banner **Instalar app** (evento `beforeinstallprompt`). Toque em **Instalar**.
   Se o banner foi dispensado, use o menu ⋮ → **Instalar app**. O banner volta depois de 30 dias
   (chave `pwaInstallPromptDismissed` no localStorage).
3. O ícone abre em tela cheia, retrato, com atalhos **Mapa** e **Relatórios** ao segurar o ícone.

Depurar no celular: `chrome://inspect` no desktop com o aparelho no USB.

## Testar a instalação no iPhone/iPad (Safari)

1. Abra o site no Safari. Depois do login aparece o banner com as instruções:
   **Compartilhar** → **Adicionar à Tela de Início**.
2. Abra pelo ícone: o app roda sem barra do Safari, com a barra de status translúcida
   (o conteúdo respeita o notch e o home indicator via `env(safe-area-inset-*)`).

Depurar: Mac com Safari → menu Desenvolver → o iPhone conectado.

## Limites do iOS

- **Sem prompt automático**: o iOS não tem `beforeinstallprompt`; a instalação é sempre manual pelo
  menu Compartilhar. Em iOS 16.4+ outros navegadores (Chrome, Edge) também conseguem adicionar à tela.
- **Push**: só no iOS/iPadOS **16.4+** e **apenas com o app instalado** na Tela de Início; a permissão tem
  que ser pedida a partir de um toque do usuário. No Safari normal não há push.
- **Armazenamento separado**: o app instalado tem cookies/localStorage próprios, então é preciso fazer
  login de novo depois de instalar. O iOS pode apagar dados de sites não usados por ~7 dias.
- **Sem execução em segundo plano**: nada de background sync/fetch nem geolocalização com o app fechado.
- **Atualização**: o service worker novo só é verificado com o app aberto. Quando há versão nova aparece
  o aviso **Nova versão disponível → Atualizar** no topo.
- Orientação, ícone e nome vêm do manifest e das metas `apple-mobile-web-app-*` em `index.html`;
  mudanças podem exigir remover e adicionar o ícone de novo.

## Cache

- Arquivos do app (`js`, `css`, `html`, fontes, sons) ficam no precache e são trocados a cada versão.
- `/api` **nunca** é cacheado (regra `NetworkOnly` e `navigateFallbackDenylist`).
- Tiles e glyphs do mapa de servidores externos usam `CacheFirst` no cache `map-tiles`
  (até 1500 entradas, 7 dias). Os `style.json` não são cacheados, então a troca de provedor vale na hora.
  Confira se os termos do provedor de mapa permitem cache local.
