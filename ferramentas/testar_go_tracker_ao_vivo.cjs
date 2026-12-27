#!/usr/bin/env node
// Teste do GO Tracker nos sites publicados (fase 5), com Chromium sem tela.
//   PW=/caminho/para/node_modules/playwright-core CHROME=/caminho/do/chrome node ferramentas/testar_go_tracker_ao_vivo.cjs
// Abre gonorte.com.br, o Manager, o Balcão e a GO Educação como um visitante que chega por um anúncio de teste.
// As tags carregam de verdade (o GTM publicado, o Pixel e o Clarity), mas tudo que elas mandariam é interceptado e
// respondido aqui: nenhum hit chega ao GA4, à Meta, ao TikTok, ao Clarity, ao Umami nem ao coletor do GO Leads, e
// o registro do aviso de cookies do Balcão também não é gravado. Nenhum formulário é enviado.
// Confere: fila antes do aceite, Consent Mode, hits do GA4 (page_view e eventos do GO Tracker com os parâmetros),
// Pixel com eventID, cookie gn_src compartilhado entre os produtos, UTMs repassadas nos links, WhatsApp, rolagem e
// recusa (nada às ferramentas, só a visita anônima ao coletor). Sai com código 1 se algo falhar.
"use strict";
const { chromium } = require(process.env.PW || "playwright-core");

const SITE = process.env.GT_SITE || "https://gonorte.com.br";
const MANAGER = process.env.GT_MANAGER || "https://manager.gonorte.com.br";
const BALCAO = process.env.GT_BALCAO || "https://balcao.gonorte.com.br";
const EDUCACAO = process.env.GT_EDUCACAO || "https://educacao.gonorte.com.br";
const GA4 = "G-XMEFCF2MKW";
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";
const UTM = "utm_source=teste_gt&utm_medium=cpc&utm_campaign=fase5_teste&utm_content=robo";

let falhas = 0;
function confere(ok, msg, extra) {
  console.log((ok ? "  ok   " : "  FALHA ") + msg + (extra !== undefined && !ok ? "  → " + JSON.stringify(extra).slice(0, 400) : ""));
  if (!ok) falhas++;
}

// Um hit do GA4 pode levar vários eventos: um na URL (com en=) e outros, um por linha, no corpo. Os parâmetros da URL
// sem en= valem para todos.
function eventosGA4(url, corpo) {
  const u = new URL(url), base = Object.fromEntries(u.searchParams);
  const comum = { ...base }; delete comum.en;
  const linhas = (corpo || "").split("\n").filter(Boolean).map((l) => ({ ...comum, ...Object.fromEntries(new URLSearchParams(l)) }));
  return [base, ...linhas].filter((e) => e.en);
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ["--no-sandbox"] });
  const reg = { ga4: [], meta: [], coletor: [], umami: 0, clarity: 0, tiktok: 0, consentimento: 0, fora: [] };

  const vazou = [];
  async function contexto() {
    // O Pixel da Meta não manda nada quando o navegador se identifica como "HeadlessChrome": usa o nome do Chrome comum.
    const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, locale: "pt-BR", userAgent: UA });
    if (process.env.GT_SIMULAR_CSP) { // testa uma liberação de CSP antes de publicar: acrescenta os domínios em connect-src
      const extra = process.env.GT_SIMULAR_CSP.split(/[ ,]+/).filter(Boolean).join(" ");
      await ctx.route(/^https:\/\/([a-z]+\.)?gonorte\.com\.br\/[^.]*(\?.*)?$/, async (r) => {
        if (r.request().resourceType() !== "document") return r.fallback();
        const resp = await r.fetch(), h = resp.headers();
        if (h["content-security-policy"]) h["content-security-policy"] = h["content-security-policy"].replace("connect-src", "connect-src " + extra);
        return r.fulfill({ response: resp, headers: h });
      });
    }
    const ok204 = (r) => r.fulfill({ status: 204, body: "" });
    // Rede de segurança, registrada primeiro (o Playwright tenta as regras da última para a primeira): um pedido de medição
    // que nenhuma regra abaixo reconheceu é segurado aqui e conta como falha no fim.
    await ctx.route(/\/(g|mp|j)\/collect|\/collect\?|facebook\.com\/tr|\/api\/send|\/api\/t(\?|$)/, (r) => { vazou.push(r.request().url().slice(0, 90)); return ok204(r); });
    await ctx.route(/google-analytics\.com\/(g|mp)\/collect|analytics\.google\.com\/g\/collect|google\.com(\.br)?\/g\/collect|g\.doubleclick\.net\/g\/collect/, (r) => {
      reg.ga4.push(...eventosGA4(r.request().url(), r.request().postData())); return ok204(r);
    });
    await ctx.route(/googleads\.g\.doubleclick\.net|google\.com(\.br)?\/(ads|pagead|ccm)|googleadservices\.com\/pagead\/conversion/, ok204);
    await ctx.route(/facebook\.com\/tr/, (r) => {
      const u = new URL(r.request().url()); const p = Object.fromEntries(u.searchParams);
      const corpo = r.request().postData() || "";
      if (!p.ev && corpo.includes("Content-Disposition")) { // às vezes o Pixel manda em multipart/form-data
        for (const m of corpo.matchAll(/name="([^"]+)"\r?\n\r?\n([^\r\n]*)/g)) p[m[1]] = m[2];
      } else if (!p.ev && corpo) Object.assign(p, Object.fromEntries(new URLSearchParams(corpo)));
      reg.meta.push({ ev: p.ev, eid: p.eid }); return ok204(r);
    });
    await ctx.route(/clarity\.ms\/collect/, (r) => { reg.clarity++; return ok204(r); });
    await ctx.route(/analytics\.tiktok\.com\/api/, (r) => { reg.tiktok++; return ok204(r); });
    await ctx.route(/\/stats\/api\/send|\/api\/send$/, (r) => { reg.umami++; return ok204(r); });
    await ctx.route(/\/api\/t(\?|$)/, (r) => { try { reg.coletor.push(JSON.parse(r.request().postData() || "{}")); } catch (e) {} return ok204(r); });
    await ctx.route(/balcao\.gonorte\.com\.br\/consentimento$/, (r) => { reg.consentimento++; return ok204(r); });
    await ctx.route(/^https:\/\/(wa\.me|api\.whatsapp\.com|[a-z.]*kiwify\.com(\.br)?)\//, (r) => { reg.fora.push(r.request().url()); return r.abort(); });
    return ctx;
  }
  // O GA4 junta os eventos e manda alguns segundos depois: espera o hit aparecer (até 15 s).
  const esperarGA = async (page, nome) => { for (let i = 0; i < 30 && !reg.ga4.some((e) => e.en === nome); i++) await page.waitForTimeout(500); };
  const limpa = () => { reg.ga4.length = 0; reg.meta.length = 0; reg.coletor.length = 0; };
  const nomesGA = () => reg.ga4.map((e) => e.en);
  const gnSrc = async (ctx) => {
    const c = (await ctx.cookies(SITE)).find((x) => x.name === "gn_src");
    if (!c) return null;
    try { return { dominio: c.domain, ...JSON.parse(decodeURIComponent(c.value)) }; } catch (e) { return { dominio: c.domain, bruto: c.value.slice(0, 40) }; }
  };
  async function aceitar(page, seletor) {
    const b = seletor ? page.locator(seletor).first() : page.getByRole("button", { name: /aceitar/i }).first();
    await b.waitFor({ state: "visible", timeout: 15000 });
    await b.click();
  }

  console.log("1. gonorte.com.br: chegada por um anúncio de teste, antes de escolher no aviso");
  let ctx = await contexto(), page = await ctx.newPage();
  await page.goto(SITE + "/?" + UTM, { waitUntil: "load" });
  await page.waitForFunction(() => window.gt && window.gt.v, null, { timeout: 15000 });
  await page.waitForTimeout(1500);
  confere(reg.ga4.length === 0, "nenhum hit ao GA4 antes do aceite", nomesGA());
  confere(reg.meta.length === 0, "nenhum hit à Meta antes do aceite", reg.meta);
  confere(!(await gnSrc(ctx)), "sem cookie gn_src antes do aceite");
  const o1 = await page.evaluate(() => window.gt.origem());
  confere(o1.ft && o1.ft.s === "teste_gt" && o1.ft.ty === "paga", "origem desta aba = teste_gt / paga", o1.ft);

  console.log("2. Aceita tudo");
  await aceitar(page, "[data-ck=aceitar]");
  await page.waitForFunction(() => !!window.google_tag_manager, null, { timeout: 15000 }).catch(() => {});
  await esperarGA(page, "page_view");
  confere(await page.evaluate(() => !!(window.google_tag_manager && window.google_tag_manager["GTM-N742HXVS"])), "GTM-N742HXVS carregado");
  const consent = await page.evaluate(() => (window.dataLayer || []).filter((e) => e && e[0] === "consent").map((e) => [e[1], e[2] && e[2].analytics_storage]));
  confere(consent.some((c) => c[0] === "default" && c[1] === "denied") && consent.some((c) => c[0] === "update" && c[1] === "granted"),
    "Consent Mode: default negado e update concedido", consent);
  const pv = reg.ga4.find((e) => e.en === "page_view");
  confere(!!pv && pv.tid === GA4, "GA4 recebeu page_view em " + GA4, nomesGA());
  confere(!!pv && String(pv.dl || "").startsWith(SITE), "page_view com o endereço da página", pv && pv.dl);
  confere(reg.meta.some((m) => m.ev === "PageView"), "Pixel recebeu PageView", reg.meta);
  const g = await gnSrc(ctx);
  confere(!!g && g.dominio === ".gonorte.com.br", "cookie gn_src em .gonorte.com.br", g);
  confere(!!g && JSON.stringify(g).includes("teste_gt"), "gn_src guarda a origem teste_gt", g);
  const links = await page.evaluate(() => [...document.querySelectorAll('a[href*="manager.gonorte.com.br"], a[href*="balcao.gonorte.com.br"], a[href*="educacao.gonorte.com.br"]')].map((a) => a.href));
  confere(links.length > 0 && links.every((h) => !h.includes("utm_source=gonorte.com.br") || h.includes("utm_source=teste_gt")),
    "links dos produtos levam a origem do anúncio (" + links.length + ")", links.filter((h) => !h.includes("teste_gt")).slice(0, 3));

  console.log("3. Rolagem e WhatsApp");
  limpa();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.55));
  await page.waitForTimeout(800);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    window.addEventListener("click", (e) => e.preventDefault(), { once: true }); // o GO Tracker registra e o navegador não sai
    let a = document.querySelector('a[href*="wa.me"], a[href*="api.whatsapp.com"]');
    if (!a) { a = document.createElement("a"); a.href = "https://wa.me/5500000000000"; a.textContent = "WhatsApp"; document.body.appendChild(a); }
    a.click();
  });
  await esperarGA(page, "whatsapp_click");
  for (let i = 0; i < 20 && !reg.meta.some((m) => m.ev === "Contact"); i++) await page.waitForTimeout(500); // o Pixel também pode atrasar
  const wz = reg.ga4.find((e) => e.en === "whatsapp_click");
  confere(nomesGA().includes("scroll"), "GA4 recebeu scroll", nomesGA());
  confere(!!wz, "GA4 recebeu whatsapp_click", nomesGA());
  // traffic_type é um nome que o GA4 reconhece (filtro de tráfego interno) e vai abreviado como tt.
  confere(!!wz && (wz.tt || wz["ep.traffic_type"]) === "paga" && wz["ep.first_source"] === "teste_gt", "whatsapp_click com traffic_type e first_source",
    wz && Object.fromEntries(Object.entries(wz).filter(([k]) => k === "tt" || k.startsWith("ep.") || k.startsWith("epn."))));
  confere(!!wz && !Object.keys(wz).some((k) => /email|phone|telefone|nome/i.test(k)), "nenhum dado pessoal nos parâmetros", wz && Object.keys(wz));
  const contato = reg.meta.find((m) => m.ev === "Contact");
  confere(!!contato && !!contato.eid, "Pixel recebeu Contact com eventID", reg.meta);
  confere(reg.coletor.some((b) => b.event === "whatsapp_click" && b.visitor_id && !String(b.visitor_id).startsWith("s-")), "coletor recebeu whatsapp_click com visitante fixo", reg.coletor.map((b) => b.event));
  await page.close();

  console.log("4. Manager: o cadastro enxerga a origem (sem enviar)");
  page = await ctx.newPage();
  const r = await page.goto(MANAGER + "/register", { waitUntil: "domcontentloaded" });
  confere(r && r.status() < 400, "/register abre", r && r.status());
  const cm = (await ctx.cookies(MANAGER)).find((c) => c.name === "gn_src");
  confere(!!cm && decodeURIComponent(cm.value).includes("teste_gt"), "o Manager recebe o gn_src do site");
  await page.close();

  console.log("5. Balcão: GTM depois do aceite e origem compartilhada");
  limpa();
  page = await ctx.newPage();
  await page.goto(BALCAO + "/", { waitUntil: "load" });
  await page.waitForTimeout(1500);
  confere(reg.ga4.length === 0, "nenhum hit ao GA4 antes do aceite no Balcão", nomesGA());
  const cb = (await ctx.cookies(BALCAO)).find((c) => c.name === "gn_src");
  confere(!!cb && decodeURIComponent(cb.value).includes("teste_gt"), "o Balcão recebe o gn_src do site");
  await aceitar(page);
  await esperarGA(page, "page_view");
  confere(reg.consentimento === 1, "registro do aviso interceptado (não gravado)", reg.consentimento);
  confere(reg.ga4.some((e) => e.en === "page_view" && e.tid === GA4), "GA4 recebeu page_view do Balcão", nomesGA());
  await page.close();

  console.log("6. GO Educação: aviso próprio e eventos");
  limpa();
  page = await ctx.newPage();
  await page.goto(EDUCACAO + "/?" + UTM, { waitUntil: "load" });
  await page.waitForFunction(() => window.gt && window.gt.v, null, { timeout: 15000 }).catch(() => {});
  confere(await page.evaluate(() => !!(window.gt && window.gt.v)), "go-tracker carregado na GO Educação");
  await aceitar(page, '[data-ge="aceitar"]').catch(() => {});
  await esperarGA(page, "page_view");
  confere(reg.ga4.some((e) => e.en === "page_view" && e.tid === GA4), "GA4 recebeu page_view da GO Educação", nomesGA());
  const kiwi = await page.evaluate(() => [...document.querySelectorAll('a[href*="kiwify"]')].map((a) => a.href));
  confere(kiwi.length === 0 || kiwi.every((h) => /[?&](s1|src|sck)=/.test(h)), "links da Kiwify levam a origem (" + kiwi.length + ")", kiwi.slice(0, 2));
  await page.close();
  await ctx.close();

  console.log("7. Recusa no site: nada às ferramentas, só a visita anônima");
  limpa(); reg.umami = 0; reg.clarity = 0;
  ctx = await contexto(); page = await ctx.newPage();
  await page.goto(SITE + "/?" + UTM + "&fbclid=TESTE_FASE5", { waitUntil: "load" });
  await page.waitForFunction(() => window.gt && window.gt.v, null, { timeout: 15000 });
  await aceitar(page, "[data-ck=recusar]");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(2500);
  confere(reg.ga4.length === 0 && reg.meta.length === 0 && reg.clarity === 0, "nenhum hit ao GA4, à Meta nem ao Clarity", { ga4: nomesGA(), meta: reg.meta, clarity: reg.clarity });
  confere(!(await gnSrc(ctx)), "sem cookie gn_src depois de recusar");
  confere(reg.coletor.length > 0 && reg.coletor.every((b) => String(b.visitor_id).startsWith("s-") && !b.lead_id && !b.first_source),
    "coletor só recebeu visita anônima (s-…, sem lead nem primeiro toque)", reg.coletor.slice(0, 2));
  confere(reg.coletor.every((b) => !JSON.stringify(b).includes("TESTE_FASE5")), "o fbclid não sai sem permissão");
  await ctx.close();

  confere(reg.tiktok === 0, "TikTok desligado (ainda sem conta)", reg.tiktok);
  confere(vazou.length === 0, "nenhum hit de medição saiu do teste", vazou.slice(0, 3));
  console.log(reg.fora.length ? "  (links externos bloqueados: " + reg.fora.length + ")" : "");
  await browser.close();
  console.log(falhas ? `\n${falhas} falha(s)` : "\nTudo certo");
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
