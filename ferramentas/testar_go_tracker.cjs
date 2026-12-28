#!/usr/bin/env node
// Teste do GO Tracker no navegador (Chromium sem tela), contra o site gerado servido localmente.
//   PW=/caminho/para/node_modules/playwright-core CHROME=/caminho/do/chrome node ferramentas/testar_go_tracker.cjs
// Sobe um servidor estático na pasta do repositório, bloqueia tudo que é de fora (Google, Meta, Clarity: nada sai do
// computador) e confere: fila antes do aceite, origem (1º e último toque), cookie só com permissão, ids de clique só com
// "Marketing", links dos produtos levando a origem, WhatsApp, rolagem, modal do Balcão (resposta simulada, sem gravar
// nada), recusa e página de obrigado do checklist. Sai com código 1 se algo falhar.
"use strict";
const path = require("path"), http = require("http"), fs = require("fs");
const { chromium } = require(process.env.PW || "playwright-core");
const RAIZ = path.resolve(__dirname, "..");
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2", ".json": "application/json" };

const servidor = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p.endsWith("/")) p += "index.html";
  const f = path.join(RAIZ, p);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": TIPOS[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});

let falhas = 0;
function confere(ok, msg, extra) {
  console.log((ok ? "  ok   " : "  FALHA ") + msg + (extra !== undefined && !ok ? "  → " + JSON.stringify(extra) : ""));
  if (!ok) falhas++;
}

(async () => {
  await new Promise((r) => servidor.listen(0, "127.0.0.1", r));
  const BASE = "http://127.0.0.1:" + servidor.address().port;
  const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ["--no-sandbox"] });

  const beacons = []; // corpos que chegariam ao coletor do GO Leads (/api/t), respondidos aqui
  async function contexto() {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort()); // nada de fora
    await ctx.route(/\/stats\//, (r) => r.abort());
    await ctx.route(/\/api\/t$/, (r) => { beacons.push(JSON.parse(r.request().postData() || "{}")); return r.fulfill({ status: 204, body: "" }); });
    return ctx;
  }
  const eventos = (page) => page.evaluate(() => (window.dataLayer || []).filter((e) => e && e.event_id).map((e) => e.event));
  const doDL = (page, nome) => page.evaluate((n) => (window.dataLayer || []).filter((e) => e && e.event === n), nome);

  console.log("1. Chegada pelo anúncio, sem escolha no aviso de cookies");
  let ctx = await contexto(), page = await ctx.newPage();
  await page.goto(BASE + "/?utm_source=instagram&utm_medium=paid_social&utm_campaign=natal_2026&fbclid=TESTE123");
  await page.waitForFunction(() => window.gt && window.gt.v);
  let o = await page.evaluate(() => window.gt.origem());
  confere(o.ft && o.ft.s === "instagram" && o.ft.ty === "paga" && o.ft.c === "natal_2026", "primeiro toque = instagram / paga / natal_2026", o.ft);
  confere(!o.ck, "fbclid não é guardado sem a permissão de Marketing", o.ck);
  confere((await eventos(page)).length === 0, "nenhum evento no dataLayer antes da escolha (ficam na fila)");
  confere(!(await ctx.cookies()).some((c) => c.name === "gn_src"), "sem cookie gn_src antes da escolha");
  await page.waitForTimeout(200);
  confere(beacons.length === 0, "nada vai ao coletor antes da escolha", beacons.length);

  console.log("2. Aceita tudo");
  await page.click("[data-ck=aceitar]");
  await page.waitForTimeout(200);
  const dl = await page.evaluate(() => window.dataLayer.map((e) => (e && e.event) || (e && e[0]) || "?"));
  const iConsent = dl.indexOf("consent"), iPv = dl.indexOf("page_view");
  confere(iConsent >= 0 && iPv > iConsent, "Consent Mode entra no dataLayer antes do primeiro evento", dl.slice(0, 6));
  const pv = (await doDL(page, "page_view"))[0] || {};
  confere(pv.utm_source === "instagram" && pv.traffic_type === "paga" && pv.page_type === "home" && /^[0-9a-f-]{20,}$/.test(pv.event_id), "page_view com origem, tipo de página e event_id", pv);
  confere(pv.page_location === BASE + "/", "page_location sem query string", pv.page_location);
  const ck = (await ctx.cookies()).find((c) => c.name === "gn_src");
  confere(!!ck, "cookie gn_src gravado depois do aceite");
  o = await page.evaluate(() => window.gt.origem());
  confere(o.ck && o.ck.fbclid === "TESTE123", "fbclid guardado depois do aceite de Marketing", o.ck);
  await page.waitForTimeout(300);
  const bpv = beacons.find((b) => b.event === "page_view") || {};
  confere(bpv.utm_campaign === "natal_2026" && /^[0-9a-f-]{20,}$/.test(bpv.visitor_id || "") && !("page_title" in bpv) && !("link_url" in bpv), "coletor recebe page_view com visitante e sem título", bpv);
  confere(!JSON.stringify(await page.evaluate(() => window.dataLayer)).includes(bpv.visitor_id), "visitor_id não vai ao dataLayer");
  // D-053: com permissão, o coletor recebe o client id do GA e os cookies da Meta (o fbc sai do fbclid da URL)
  await ctx.addCookies([{ name: "_ga", value: "GA1.1.123456789.1798400000", url: BASE }, { name: "_fbp", value: "fb.1.1798400000000.987654321", url: BASE }]);
  beacons.length = 0;
  await page.evaluate(() => window.gt("lead_form_view", { form_id: "teste_ids" }));
  await page.waitForTimeout(200);
  const bids = (beacons.find((b) => b.event === "lead_form_view") || {}).ids || {};
  confere(bids.ga === "123456789.1798400000" && bids.fbp === "fb.1.1798400000000.987654321" && /^fb\.1\.\d+\.TESTE123$/.test(bids.fbc || ""), "coletor recebe ga, fbp e fbc com permissão", bids);
  confere(!JSON.stringify(await page.evaluate(() => window.dataLayer)).includes("987654321"), "os identificadores não vão ao dataLayer");

  console.log("3. Volta direto (sem utm) e navega: o último toque continua o do anúncio");
  await page.goto(BASE + "/para-agencias/");
  await page.waitForFunction(() => window.gt && window.gt.v);
  o = await page.evaluate(() => window.gt.origem());
  confere(o.lt.s === "instagram" && o.ft.s === "instagram", "origem mantida entre páginas", o.lt);
  confere((await doDL(page, "page_view"))[0].page_type === "produto", "page_type = produto em /para-agencias/");

  console.log("4. Clique num botão do Manager leva a origem real e conta interesse");
  const alvo = await page.$('a[href*="manager.gonorte.com.br/register"]');
  await alvo.evaluate((a) => { a.removeAttribute("target"); a.addEventListener("click", (e) => e.preventDefault()); });
  await alvo.click();
  await page.waitForTimeout(150);
  const href = await alvo.evaluate((a) => a.href);
  const u = new URL(href);
  confere(u.searchParams.get("utm_source") === "instagram" && u.searchParams.get("utm_medium") === "paid_social" && u.searchParams.get("utm_campaign") === "natal_2026", "link do Manager com a origem do anúncio", href);
  confere(!u.searchParams.has("utm_content"), "utm_content do gerador (botão) sai quando o anúncio não tem utm_content", href);
  confere(u.searchParams.get("fbclid") === "TESTE123", "fbclid repassado (com Marketing)", href);
  const mi = (await doDL(page, "manager_interest"))[0] || {};
  confere(mi.product_name === "GO Manager" && mi.link_url && !/\?/.test(mi.link_url), "manager_interest com produto e link sem query", mi);
  const fbq = await page.evaluate(() => (window.fbq && window.fbq.queue || []).map((a) => [a[0], a[1], a[3] && a[3].eventID]));
  confere(fbq.some((a) => a[1] === "ViewContent" && a[2] === mi.event_id), "Pixel recebe ViewContent com o mesmo event_id", fbq);
  confere(!fbq.some((a) => a[1] === "Lead"), "Pixel não recebe mais Lead por clique", fbq);
  await ctx.close();

  console.log("5. WhatsApp, rolagem e modal do Balcão (resposta simulada)");
  ctx = await contexto(); page = await ctx.newPage();
  await page.goto(BASE + "/?glr=ABCD2345");
  await page.waitForFunction(() => window.gt && window.gt.v);
  await page.click("[data-ck=aceitar]");
  await page.waitForTimeout(100);
  await page.$eval("a.wa-float", (a) => { a.removeAttribute("target"); a.addEventListener("click", (e) => e.preventDefault()); });
  await page.click("a.wa-float");
  const wa = (await doDL(page, "whatsapp_click"))[0] || {};
  confere(wa.cta === "botao_flutuante" && wa.lead_id === "ABCD2345", "whatsapp_click do botão flutuante com lead_id", wa);
  confere(!JSON.stringify(wa).includes("text="), "whatsapp_click sem o texto da mensagem");
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(300);
  const sc = (await doDL(page, "scroll")).map((e) => e.percent_scrolled);
  confere(JSON.stringify(sc) === "[25,50,75,90]", "rolagem 25/50/75/90 uma vez cada", sc);
  await page.evaluate(() => window.scrollTo(0, 0));
  let corpo = null;
  await page.route("**/api/lead", async (r) => { corpo = JSON.parse(r.request().postData()); await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, tipo: "planos", mensagem: "teste", link: "https://balcao.gonorte.com.br/#planos" }) }); });
  await page.route("**/api/lead/**", (r) => r.fulfill({ status: 204, body: "" }));
  await page.click('a[data-lead="balcao"]');
  await page.waitForTimeout(300);
  confere((await doDL(page, "balcao_interest")).length === 1, "balcao_interest ao abrir o modal");
  confere((await doDL(page, "lead_form_view")).some((e) => e.form_id === "balcao_modal"), "lead_form_view do modal");
  await page.fill("#lead-form [name=nome]", "Pessoa Teste");
  await page.fill("#lead-form [name=whatsapp]", "11912345678");
  await page.fill("#lead-form [name=email]", "teste@exemplo.invalid");
  await page.check("#lead-form [name=perfil][value=viajante]").catch(() => page.selectOption("#lead-form [name=perfil]", "viajante"));
  confere((await doDL(page, "lead_form_start")).length === 1, "lead_form_start uma vez");
  await page.waitForTimeout(2600); // o Balcão recusa envio em menos de 2,5 s
  await page.click("#lead-form button[type=submit]");
  await page.waitForTimeout(300);
  confere(corpo && corpo.glr === "ABCD2345", "o envio leva o código do lead (glr)", corpo && corpo.glr);
  const sub = (await doDL(page, "lead_form_submit"))[0] || {};
  confere(sub.form_id === "balcao_modal" && sub.product_name === "GO Balcão", "lead_form_submit depois da resposta do Balcão", sub);
  const tudo = JSON.stringify(await page.evaluate(() => window.dataLayer));
  confere(!/Pessoa Teste|teste@exemplo|91234/.test(tudo), "nenhum dado pessoal no dataLayer");
  const fbq2 = await page.evaluate(() => (window.fbq && window.fbq.queue || []).filter((a) => a[1] === "Lead").length);
  confere(fbq2 === 1, "um só Lead no Pixel", fbq2);
  await ctx.close();

  console.log("5b. Sai da página sem escolher: a fila vai anônima ao coletor (D-050 do GO Leads)");
  ctx = await contexto(); page = await ctx.newPage();
  let antes = beacons.length;
  await page.goto(BASE + "/?utm_source=instagram&utm_medium=social&glr=ABCD2345");
  await page.waitForFunction(() => window.gt && window.gt.v);
  await page.waitForTimeout(200);
  confere(beacons.length === antes, "nada sai enquanto o aviso está aberto", beacons.length - antes);
  // Aba escondida (trocou de aba ou fechou): o mesmo caminho do pagehide
  await page.evaluate(() => { Object.defineProperty(document, "visibilityState", { get: () => "hidden", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
  await page.waitForTimeout(300);
  let anon = beacons.slice(antes);
  confere(anon.some((b) => b.event === "page_view"), "page_view anônimo chegou ao coletor", anon.map((b) => b.event));
  confere(anon.every((b) => /^s-/.test(b.visitor_id) && !b.lead_id && !b.first_source && !b.first_medium), "anônimo: visitante s-…, sem lead_id e sem primeiro toque", anon[0]);
  confere(anon.every((b) => b.utm_source === "instagram"), "a origem desta visita vai junto", anon[0] && anon[0].utm_source);
  await ctx.close();

  console.log("6. Recusa");
  ctx = await contexto(); page = await ctx.newPage();
  antes = beacons.length;
  await page.goto(BASE + "/?utm_source=google&utm_medium=cpc&gclid=G1");
  await page.waitForFunction(() => window.gt && window.gt.v);
  await page.click("[data-ck=recusar]");
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(300);
  confere((await eventos(page)).length === 0, "nada no dataLayer depois de recusar");
  confere(!(await ctx.cookies()).some((c) => c.name === "gn_src"), "sem cookie gn_src depois de recusar");
  o = await page.evaluate(() => window.gt.origem());
  confere(o.lt.s === "google" && o.lt.ty === "paga" && !o.ck, "origem só na aba (sessionStorage), sem gclid", o);
  anon = beacons.slice(antes);
  confere(anon.some((b) => b.event === "page_view") && anon.some((b) => b.event === "scroll"), "depois de recusar, page_view e rolagem vão anônimos", anon.map((b) => b.event));
  confere(anon.every((b) => /^s-/.test(b.visitor_id) && !JSON.stringify(b).includes("G1")), "anônimo e sem gclid", anon[0]);
  confere(anon.every((b) => !("ids" in b)), "visita anônima não leva identificadores (D-053)");
  await ctx.close();

  console.log("7. Busca orgânica e página de obrigado do checklist");
  ctx = await contexto(); page = await ctx.newPage();
  await page.goto(BASE + "/checklist-passagem/", { referer: "https://www.google.com.br/" });
  await page.waitForFunction(() => window.gt && window.gt.v);
  await page.click("[data-ck=aceitar]").catch(() => {});
  await page.waitForTimeout(150);
  o = await page.evaluate(() => window.gt.origem());
  confere(o.lt.s === "google" && o.lt.m === "organic" && o.lt.ty === "organica", "Google sem utm = orgânica", o.lt);
  confere(await page.$eval('input[name="utm_source"]', (i) => i.value) === "google", "campo oculto utm_source preenchido com a origem");
  const ob = fs.readdirSync(path.join(RAIZ, "checklist-passagem")).find((f) => /^obrigado-.*\.html$/.test(f));
  await page.goto(BASE + "/checklist-passagem/" + ob);
  await page.waitForFunction(() => window.gt && window.gt.v);
  await page.waitForTimeout(200);
  confere((await doDL(page, "lead_form_submit")).length === 1, "lead_form_submit na página de obrigado");
  await page.reload(); await page.waitForFunction(() => window.gt && window.gt.v); await page.waitForTimeout(200);
  confere((await doDL(page, "lead_form_submit")).length === 0, "recarregar não conta de novo");

  console.log("8. Vídeo e 1 minuto na página (fase 6)");
  ctx = await contexto(); page = await ctx.newPage();
  await page.clock.install(); // relógio controlado: o minuto passa na hora
  await page.goto(BASE + "/");
  await page.waitForFunction(() => window.gt && window.gt.v);
  await page.click("[data-ck=aceitar]");
  await page.clock.runFor(30_000);
  confere((await doDL(page, "engaged_minute")).length === 0, "30 s ainda não contam");
  await page.clock.runFor(31_000);
  confere((await doDL(page, "engaged_minute")).length === 1, "engaged_minute aos 60 s de aba visível");
  await page.clock.runFor(120_000);
  confere((await doDL(page, "engaged_minute")).length === 1, "uma vez por página");
  await page.evaluate(() => {
    const v = document.createElement("video"); v.setAttribute("data-gt-video", "apresentacao"); document.body.appendChild(v);
    v.dispatchEvent(new Event("play")); v.dispatchEvent(new Event("play"));
    const b = document.createElement("button"); b.setAttribute("data-gt-video", "youtube_home"); b.textContent = "Ver"; document.body.appendChild(b); b.click();
  });
  const vids = (await doDL(page, "video_play")).map((e) => e.cta);
  confere(vids.length === 2 && vids.includes("apresentacao") && vids.includes("youtube_home"), "video_play do <video> e do botão, uma vez cada", vids);

  await browser.close();
  servidor.close();
  console.log(falhas ? `\n${falhas} falha(s)` : "\nTudo certo");
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
