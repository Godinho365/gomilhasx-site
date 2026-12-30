# GO Tracker: manutenção

O GO Tracker é a camada de eventos e de origem da GONORTE: de onde a pessoa veio, o que ela fez nos sites e quanto isso
virou de receita, só com ferramentas grátis (GTM, GA4, Clarity, Pixel da Meta, Umami e o coletor próprio do GO Leads).
As 5 fases estão no ar desde 27/12/2026; a fase 6 (ficha do cliente e painel em abas) veio depois. Diagnóstico e plano: `auditoria-gomilhasx/go-tracker/01-diagnostico.md`, no servidor.

## Mapa: onde fica cada peça

| Peça | Repositório | Onde |
|---|---|---|
| Script dos eventos e da origem (`gn_src`) | site | `assets/go-tracker.js` (este documento, abaixo) |
| Mesmo script na GO Educação, com aviso próprio (`ge_consent`) | goeducacao | `site/assets/go-tracker.js`, `site/assets/consentimento.js` |
| Contêiner do GTM `GTM-N742HXVS` | site | `ferramentas/gerar_gtm_go_tracker.py` → `docs/go-tracker/gtm-go-tracker.json` (versão 2 publicada em 27/12) |
| Coletor `/api/t`, origem no lead, painel | GO Leads | D-047 a D-051; `POST /api/t`, `track_events`; painel em `track.gonorte.com.br` (só `/login` e `/marketing`), com as abas Visão geral, Origens, Campanhas, Vendas, Clientes e Investimento |
| Ficha do cliente | GO Leads | aba Clientes do painel e botão "Abrir a ficha" no lead: LTV, tempo até a compra, visitas, checkouts, selo "provavelmente humano", jornada, conversas, dados e origem (D-051) |
| Origem no cadastro | Manager | `gn_src` → `signupUtm.gt`; Balcão: `SiteLead.goleads_ref` → `leadRef` |
| Cadastro e compra pelo servidor | Manager | `src/server/server-events.ts` (GA4 Measurement Protocol, TikTok Events API, receita no Umami) |
| Compra pelo servidor | Balcão | `bot/server_events.py` (o mesmo, com `event_id` = `order-<id>`) |
| Pixel pelo servidor (API de Conversões) | Manager e Balcão | já existia; o mesmo `event_id` do navegador evita contar em dobro |
| CSP do site e da GO Educação | Manager | `docker/Caddyfile` (blocos do gonorte.com.br e do educacao) |
| CSP das páginas públicas do Manager | Manager | `src/lib/csp.ts` (`GOOGLE_TAG`, `META_TAG`, `TIKTOK_TAG`, `GOOGLE_ADS_TAG`, `TAG_ASSISTANT`) |
| CSP do Balcão | Balcão | `bot/csp.py` (`GA4_*`, `GTM_*`, `META_*`) |

## Variáveis do servidor (fase 4)

Ficam no `.env` do Manager (`MilhasX/.env`) e do Balcão (`.env` da pasta do Balcão). Sem a chave, o envio daquele destino
fica desligado e nada quebra.

| Variável | Para quê |
|---|---|
| `GA4_MP_API_SECRET` | Chave "GO Tracker servidor" do Measurement Protocol (GA4 › Administrador › Fluxos de dados › GONORTE). Criada em 27/12 |
| `GA4_MEASUREMENT_ID` | Opcional; o padrão é `G-XMEFCF2MKW` |
| `TIKTOK_PIXEL_ID`, `TIKTOK_EVENTS_TOKEN` | Desligado até existir conta no TikTok Ads. Ao ligar: tag no GTM, `VERSAO` do aviso de cookies sobe e a política cita o TikTok |
| `UMAMI_COLLECT_URL`, `UMAMI_WEBSITE_ID` | Receita das compras no Umami (evento `compra`); o padrão é `http://umami:3000/api/send` |

O cadastro e a compra só vão ao GA4 quando a pessoa aceitou "Analíticos", e ao TikTok só com "Marketing" (o consentimento
fica guardado na conta e no pedido).

## Arquivos do site

| Arquivo | Papel |
|---|---|
| `assets/go-tracker.js` | O script. Lista de eventos, parâmetros comuns, origem (`gn_src`), eventos automáticos e envio ao dataLayer e ao Pixel |
| `assets/consentimento.js` | Aviso de cookies. Agora publica `window.gnConsent` e dispara `gn:consent`. Deixou de mandar `Lead` a cada clique |
| `assets/lead.js` | Modal do Balcão. A origem vem do GO Tracker, o envio leva o `glr`, e `lead_form_submit` sai quando o Balcão responde |
| `assets/site-motion.js` | O bloco que levava a origem ao Manager saiu: o GO Tracker faz isso para os 3 produtos |
| `_fontes/base.html`, `ferramentas/gerar_site.py` | Carregam o `go-tracker.js?v=<hash>` só depois do evento `load` (sem disputar banda com a imagem principal). Os cliques antes disso não contam; o `page_view` e a origem, sim |
| `_fontes/formulario-balcao.html`, `_fontes/paginas/contato.html`, `_fontes/paginas/viagens-em-grupo.html` | `data-gt-form` e os eventos de envio |
| `checklist-passagem/*` | Script, `data-gt-form` e `data-gt-submit` na página de obrigado. O `Lead` antigo do `site.js` saiu |
| `ferramentas/gerar_gtm_go_tracker.py` → `docs/go-tracker/gtm-go-tracker.json` | O que importar no GTM |
| `ferramentas/testar_go_tracker.cjs` | Teste no navegador (veja "Testes") |

## Como usar no HTML

- **Formulário:** `<form data-gt-form="identificador">`. O `lead_form_view` sai quando 40% do formulário aparece na tela, e o `lead_form_start` no primeiro campo tocado, uma vez cada. Campos ocultos `utm_*` vazios recebem a origem.
- **Envio do formulário:** o script do formulário chama `gt("lead_form_submit", { form_id: "identificador" })` **depois** que o servidor confirma.
  - Formulário de página inteira: use `<body data-gt-submit="identificador">` na página de obrigado. O evento sai uma vez por aba.
- **Evento específico num link:** `data-gt="consultation_interest"`, junto dos eventos automáticos.
- **Vídeo que só carrega no clique** (capa com botão de play): `data-gt-video="nome_do_video"` no botão. Um `<video>` da página conta sozinho; use o mesmo atributo para dar nome.
- **Tipo de página ou produto fora do padrão:** `<meta name="gt-page-type" content="landing">` e `<meta name="gt-product" content="manager|balcao|educacao|passagens">`.
- **Em qualquer script:** `if (window.gt) gt("evento", { form_id, cta, product_name, product_category, value, currency })`. Um nome fora da lista é ignorado, e um parâmetro fora da lista é descartado.

## Eventos

| Evento | Quando | Meta Pixel |
|---|---|---|
| `page_view` | quando a página aparece na tela (no dataLayer; o GA4 recebe pela tag do Google). Página carregada por trás (pré-carregamento do anúncio no Instagram/Facebook, pré-renderização do navegador) só conta se for mostrada | — (o PageView sai do aviso) |
| `scroll` | 25, 50, 75 e 90% (`percent_scrolled`) | — |
| `outbound_click` | link para fora da GONORTE | — |
| `whatsapp_click` | `wa.me`, `api.whatsapp.com` e o formulário de contato | Contact |
| `phone_click`, `email_click` | `tel:` e `mailto:` | Contact |
| `lead_form_view`, `lead_form_start` | formulários com `data-gt-form` | — |
| `lead_form_submit` | envio confirmado: modal do Balcão, cotação de grupo, checklist | Lead |
| `manager_interest` | link para `manager…/register` | ViewContent |
| `balcao_interest` | link para o Balcão (abre o modal) | ViewContent |
| `course_interest` | link para a GO Educação | ViewContent |
| `checkout_started` | link para a Kiwify | InitiateCheckout |
| `supplier_interest`, `milheiro_interest` | clique em produto em /vender-milhas/ e /para-milheiros/ | — (já saiu o ViewContent) |
| `consultation_interest` | formulário de contato | — (já saiu o Contact) |
| `ticket_quote_request` | cotação de grupo enviada | — (já saiu o Lead) |
| `engaged_minute` | 60 s com a aba visível, uma vez por página (fase 6) | — |
| `video_play` | play num `<video>` ou clique em `[data-gt-video="nome"]` (vídeo que carrega no clique), uma vez por vídeo; `cta` = nome | — |
| `lead_created`, `lead_qualified`, `manager_signup`, `product_interest`, `purchase`, `subscription_started`, `booking_completed` | já aceitos pelo script; disparados nas fases 2 a 4 (GO Leads, produtos e servidor) | Lead / CompleteRegistration / … |

> Interesse por produto (`balcao_interest`, `manager_interest`, `course_interest`): dentro do próprio produto, só conta o clique que abre o pagamento (`/assinar`, `/checkout`). Âncoras da mesma página (`#planos`) e outras páginas (`/membros`) não contam.

**Parâmetros de todo evento:** `event_id`, `page_location` (sem query), `page_title`, `page_type`, `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term` (último toque), `traffic_type` (direta, orgânica, paga ou referência), `first_source`, `first_medium`, `product_name`, `product_category` e `lead_id` (o glr; `null` quando não há).

**Extras:** `form_id`, `cta`, `link_url` (sem query), `link_domain`, `link_type`, `percent_scrolled`, `value`, `currency` e `tool_name`. Todo parâmetro vai sempre presente (`null` quando vazio), para o GTM não herdar o valor do evento anterior.

**Nunca entram:** nome, e-mail, telefone, texto digitado, query da URL nem o texto da mensagem do WhatsApp.

## Origem (cookie `gn_src`)

- **Toque desta visita:**
  - utm_* da URL;
  - sem utm: o domínio de quem mandou (busca = `organic`, rede social = `social`, outro site = `referral`);
  - com gclid, fbclid ou ttclid sem utm: `google`, `meta` ou `tiktok` / `cpc`.
  - Os links internos (`utm_source=gonorte.com.br`) e os domínios da GONORTE não contam.
- **Tipo do toque:**
  - **paga:** id de clique ou `utm_medium` cpc, ppc, paid, paid_social, cpm, display ou ads;
  - **referência:** referral, parceria, afiliado ou indicacao;
  - **orgânica:** o resto que tem origem;
  - **direta:** nenhuma origem.
- **Primeiro toque:** o do primeiro registro. **Último toque:** o mais recente que não seja direto (uma visita direta não apaga a origem).
- **Onde fica:**
  - Sem permissão no aviso, fica só nesta aba (sessionStorage), como antes.
  - Com "Analíticos" ou "Marketing", vai para o cookie first-party `gn_src` em `.gonorte.com.br`, por 90 dias, `SameSite=Lax` e `Secure`.
  - Os ids de clique só entram com "Marketing".
  - Ao recusar, o cookie é apagado.
- **Links do site para o Manager, o Balcão e a GO Educação** (que o gerador marca com `utm_source=gonorte.com.br`):
  - quando a pessoa chegou de fora, os cinco utm_* viram os do último toque;
  - com "Marketing", o id de clique vai junto.
  - O botão clicado continua no Umami (`clique_produto`) e no evento (`cta`).

## Consentimento e entrega

- Antes da escolha, os eventos ficam numa fila (até 40). Ao aceitar, entram no dataLayer **depois** do Consent Mode. Ao recusar, ou ao sair da página (aba escondida ou `pagehide`) sem escolher, a fila vai só ao coletor próprio como **visita anônima** (veja abaixo); nada vai ao dataLayer nem aos pixels.
- **Meta Pixel:** recebe `fbq("track", …, { eventID: event_id })` só com "Marketing". O mesmo `event_id` serve para a API de Conversões não contar em dobro.
- **Coletor próprio (GO Leads, D-047):**
  - O `data-endpoint="/api/t"` (no carregador da `base.html` e no checklist) manda cada evento por `sendBeacon`, também só depois do aceite.
  - O Caddy do gonorte.com.br repassa `/api/t` ao GO Leads.
  - O corpo é o evento sem `page_title` e sem `link_url`, mais `visitor_id`.
  - `visitor_id` é um id aleatório guardado junto da origem (`gn_src`). Vai **só** ao coletor, nunca ao dataLayer nem aos pixels. O GO Leads usa esse id para juntar as visitas do mesmo navegador e, quando a pessoa chega com o código do lead, ligar as visitas anteriores ao lead.
  - **Visita anônima (D-050 do GO Leads, 27/12/2026):** sem o aceite, o corpo vai sem `lead_id`, `first_source`, `first_medium` e ids de clique, e o `visitor_id` vira `s-` + o id que só vale nesta aba (sessionStorage). O GO Leads nunca liga um visitante `s-…` a lead. Depois de recusar, os eventos seguintes da página vão anônimos na hora.
  - **Identificadores para o servidor (D-053 do GO Leads):** com permissão, o corpo leva `ids`: o client id do GA (cookie `_ga`, com "Analíticos") e os cookies `_fbp`/`_fbc` e os ids de clique `gclid`/`ttclid` (com "Marketing"; o `_fbc` sai do fbclid quando o cookie ainda não existe). O GO Leads usa esses ids para avisar o GA4 (`qualify_lead`, `close_convert_lead`) e a Meta (`QualifiedLead`, `ConvertedLead`) quando o lead fica qualificado ou é convertido. Nunca vão ao dataLayer nem aos pixels; a visita anônima não leva nenhum.
  - Sem `data-endpoint`, nada é enviado.

## GTM (manual, uma vez)

1. GTM › Administrador › **Importar contêiner** › `docs/go-tracker/gtm-go-tracker.json` › espaço de trabalho novo › **Mesclar** › **Renomear em conflito**.
2. Confira a variável `GT - GA4 ID` = `G-XMEFCF2MKW` (o ID que já está no contêiner).
3. **Visualizar** (Preview) em `https://gonorte.com.br/?gt_debug=1` e aceite o aviso. A tag `GT - GA4 - Eventos do GO Tracker` deve disparar em cliques, formulários e rolagem 25/50/75.
4. **Publicar.**
5. **GA4:**
   - Administrador › Definições personalizadas › crie as **dimensões de evento** `page_type`, `traffic_type`, `product_name`, `product_category`, `form_id`, `cta`, `lead_id`, `first_source` e `link_type`;
   - em Eventos, marque como **evento-chave** `lead_form_submit`, `manager_interest`, `whatsapp_click` e `checkout_started`.
   - As conversões antigas de 18/12 (`cadastro_manager`, `inicio_pagamento_balcao`, `lead_educacao`, `compra_curso`) continuam; não apague.
6. Deixe a **medição otimizada** como está: o GA4 já manda `scroll` em 90% e `click` para fora. O GO Tracker não repete o 90%.

O Preview funciona no site publicado: a CSP libera o Tag Assistant desde a fase 4.

## Testes

**Antes de publicar (local, nada sai do computador):**

```bash
python3 ferramentas/gerar_site.py && python3 .github/scripts/checar_site.py
PW=/home/deploy/manager_gomilhasx-app/MilhasX/node_modules/playwright-core \
CHROME=/home/deploy/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell \
node ferramentas/testar_go_tracker.cjs
```

- O teste sobe um servidor local e bloqueia tudo de fora (nada vai ao Google nem à Meta).
- O envio do modal do Balcão é simulado: não grava lead.
- Confere a fila antes do aceite, a origem, o cookie, os ids de clique, os links dos produtos, o WhatsApp, a rolagem, o modal, a recusa, a busca orgânica e a página de obrigado.
- Para conferir à mão no site publicado, abra `?gt_debug=1`: cada evento aparece no console.

**Depois de publicar (nos 4 sites no ar, fase 5):**

```bash
PW=/home/deploy/manager_gomilhasx-app/MilhasX/node_modules/playwright-core \
CHROME=/home/deploy/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell \
node ferramentas/testar_go_tracker_ao_vivo.cjs
```

- Abre gonorte.com.br, o Manager, o Balcão e a GO Educação como quem chega por um anúncio de teste (`utm_source=teste_gt`).
- O GTM publicado, o Pixel e o Clarity carregam de verdade, mas todo hit é interceptado e respondido pelo teste: nada chega
  ao GA4, à Meta, ao Clarity, ao Umami nem ao coletor, e o registro do aviso de cookies do Balcão não é gravado. Nenhum
  formulário é enviado.
- Confere: fila antes do aceite, Consent Mode, `page_view` e eventos do GO Tracker no GA4 (com os parâmetros e sem dado
  pessoal), Pixel com `eventID`, `gn_src` em `.gonorte.com.br` lido pelo Manager e pelo Balcão, UTMs nos links dos
  produtos, rolagem, WhatsApp e recusa (só a visita anônima vai ao coletor).
- Para testar uma liberação de CSP antes de publicar: `GT_SIMULAR_CSP="https://dominio1 https://dominio2"` acrescenta os
  domínios em `connect-src` só no navegador do teste.
- O que este teste substitui: o modo Visualizar do GTM, a DebugView do GA4 e o Pixel Helper, que pedem uma pessoa no
  navegador. Para olhar à mão, eles continuam valendo (a CSP já libera o Tag Assistant).

## Conferência mensal (10 minutos)

1. Rode o teste ao vivo acima.
2. GA4 › Relatórios › Tempo real: chegam `page_view` e eventos do GO Tracker? Admin › Fluxos de dados não pode dizer
   "Nenhum dado recebido nas últimas 48 horas".
3. GA4 › Admin › Eventos: `lead_form_submit`, `manager_interest`, `whatsapp_click` e `checkout_started` marcados como
   evento-chave (o GA4 só deixa marcar depois que o evento chegou uma vez).
4. Painel `track.gonorte.com.br/marketing`: visitas, origem dos leads e receita do período batem com o Umami e com as vendas?
5. GTM: algum aviso novo em "Qualidade do contêiner"? Versão publicada continua a 2 (ou a que você publicou depois)?

## Problemas conhecidos e como foram resolvidos

- **GA4 sem dados (achado na fase 5, 27/12):** o GA4 passou a mandar os hits para `https://analytics.google.com/g/collect`
  e, com os sinais do Google, para `stats.g.doubleclick.net`. O curinga `https://*.analytics.google.com` da CSP não cobre o
  domínio sem prefixo, então o hit principal era bloqueado no site, no Manager, no Balcão e na GO Educação. A correção
  libera os dois domínios em `connect-src` nas três CSPs. Se o GA4 voltar a ficar sem dados, procure no console do
  navegador "violates the following Content Security Policy directive".
- **Pixel no teste automático:** o Pixel da Meta não manda nada quando o navegador se identifica como "HeadlessChrome".
  O teste usa o nome do Chrome comum.
- **`traffic_type` no GA4:** é um nome que o GA4 também usa nos filtros de tráfego interno (vai abreviado como `tt`). Os
  valores do GO Tracker (`direta`, `organica`, `paga`, `referencia`) não batem com `internal` nem `developer`, então nenhum
  filtro descarta os eventos. Não crie filtro de dados com esses valores.

## Mudou algo?

- **Evento novo:** entra em `EVENTOS` (go-tracker.js), em `EVENTOS_GA4` (gerar_gtm_go_tracker.py, se for ao GA4), nesta tabela e, se fizer sentido, em `META`. Depois, gere e importe o JSON de novo.
- **Parâmetro novo:** entra em `EXTRAS` e em `PARAMETROS` (gerador do GTM) e vira dimensão no GA4.
- **Ferramenta nova** que precise de cookie: entra no aviso (`consentimento.js`, com a `VERSAO` subindo), na política de privacidade e na CSP.

## Desempenho (medido em 24/12/2026)

- **Como foi medido:** Lighthouse 12 no perfil de celular, com 5 execuções por página e mediana, num servidor local com gzip, como o Caddy.
- **Diferença entre as versões:** o "antes" é o main de 23/12, sem o PR 170. O "final" é esta branch, já em cima do PR 170.
- **Resultado:** o GO Tracker soma cerca de 7 KB transferidos (gzip).
  - Com `defer`, o LCP da home subia cerca de 150 ms.
  - Carregando depois do `load`, ficou igual.

| Página | Versão | Nota | FCP (ms) | LCP (ms) | TBT (ms) | CLS | KB |
|---|---|---|---|---|---|---|---|
| home | antes | 99 | 800 | 1964 | 35 | 0 | 264 |
| home | final | 99 | 755 | 1960 | 42 | 0 | 271 |
| calculadora-valor-da-milha | antes | 100 | 774 | 1656 | 0 | 0 | 96 |
| calculadora-valor-da-milha | final | 100 | 758 | 1655 | 9 | 0 | 103 |
| contato | antes | 100 | 793 | 1657 | 0 | 0 | 112 |
| contato | final | 100 | 755 | 1580 | 61 | 0 | 119 |
| para-agencias | antes | 100 | 759 | 1658 | 28 | 0 | 94 |
| para-agencias | final | 100 | 759 | 1654 | 0 | 0 | 101 |

O GTM, o Clarity e o Pixel não entram na medição: eles só carregam depois do aceite, como antes.
