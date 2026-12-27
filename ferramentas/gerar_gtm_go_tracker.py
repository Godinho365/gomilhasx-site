#!/usr/bin/env python3
"""Gera docs/go-tracker/gtm-go-tracker.json: o que o GO Tracker precisa no contêiner do GTM (GTM-N742HXVS), para importar.

    python3 ferramentas/gerar_gtm_go_tracker.py

No GTM: Administrador › Importar contêiner › escolha o arquivo › espaço de trabalho novo › "Mesclar" › "Renomear tags,
acionadores e variáveis em conflito". Nada existente é apagado; tudo o que entra começa com "GT - ".

O que entra:
- variáveis da camada de dados (um por parâmetro do GO Tracker) e a constante com o ID do GA4 (G-XMEFCF2MKW, o que já está
  no contêiner publicado);
- uma tag de evento do GA4 para os eventos do GO Tracker, com os parâmetros. page_view fica de fora (a tag do Google já
  manda) e a rolagem de 90% também (a medição otimizada do GA4 já manda "scroll" em 90%): assim nada conta em dobro.
O Pixel da Meta não passa pelo GTM: o GO Tracker chama o fbq direto, com eventID (veja docs/go-tracker/README.md).
"""
from __future__ import annotations

import json
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
SAIDA = RAIZ / "docs/go-tracker/gtm-go-tracker.json"
GA4_ID = "G-XMEFCF2MKW"  # lido do contêiner publicado (gtm.js?id=GTM-N742HXVS) em 24/12/2026

PARAMETROS = ["event_id", "page_type", "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "traffic_type",
              "first_source", "first_medium", "product_name", "product_category", "lead_id", "form_id", "cta", "link_url",
              "link_domain", "link_type", "percent_scrolled", "value", "currency", "tool_name"]
EVENTOS_GA4 = ["outbound_click", "whatsapp_click", "phone_click", "email_click", "lead_form_view", "lead_form_start", "lead_form_submit",
               "lead_created", "lead_qualified", "balcao_interest", "manager_interest", "manager_signup", "supplier_interest",
               "milheiro_interest", "consultation_interest", "ticket_quote_request", "course_interest", "product_interest",
               "checkout_started", "subscription_started", "booking_completed", "engaged_minute", "video_play"]
# purchase fica fora de propósito: a compra é confirmada no servidor (Measurement Protocol, fase 4), não no navegador.

A, C = "0", "0"  # ids do arquivo; o GTM troca pelos do contêiner na importação


def tpl(chave: str, valor: str) -> dict:
    return {"type": "TEMPLATE", "key": chave, "value": valor}


def variavel(i: int, nome: str, tipo: str, params: list[dict]) -> dict:
    return {"accountId": A, "containerId": C, "variableId": str(i), "name": nome, "type": tipo, "parameter": params}


def filtro(tipo: str, a: str, b: str) -> dict:
    return {"type": tipo, "parameter": [tpl("arg0", a), tpl("arg1", b)]}


def principal() -> None:
    variaveis = [variavel(1, "GT - GA4 ID", "c", [tpl("value", GA4_ID)])]
    for i, p in enumerate(PARAMETROS, start=2):
        variaveis.append(variavel(i, f"GT - dl - {p}", "v", [{"type": "INTEGER", "key": "dataLayerVersion", "value": "2"},
                                                              {"type": "BOOLEAN", "key": "setDefaultValue", "value": "false"},
                                                              tpl("name", p)]))
    acionadores = [
        {"accountId": A, "containerId": C, "triggerId": "1", "name": "GT - Eventos do GO Tracker", "type": "CUSTOM_EVENT",
         "customEventFilter": [filtro("MATCH_REGEX", "{{_event}}", "^(" + "|".join(EVENTOS_GA4) + ")$")]},
        {"accountId": A, "containerId": C, "triggerId": "2", "name": "GT - Rolagem 25/50/75", "type": "CUSTOM_EVENT",
         "customEventFilter": [filtro("EQUALS", "{{_event}}", "scroll")],
         "filter": [filtro("MATCH_REGEX", "{{GT - dl - percent_scrolled}}", "^(25|50|75)$")]},
    ]
    tabela = {"type": "LIST", "key": "eventSettingsTable", "list": [
        {"type": "MAP", "map": [tpl("parameter", p), tpl("parameterValue", "{{GT - dl - " + p + "}}")]} for p in PARAMETROS]}
    tags = [{
        "accountId": A, "containerId": C, "tagId": "1", "name": "GT - GA4 - Eventos do GO Tracker", "type": "gaawe",
        "parameter": [tpl("eventName", "{{Event}}"), tpl("measurementIdOverride", "{{GT - GA4 ID}}"),
                      {"type": "BOOLEAN", "key": "sendEcommerceData", "value": "false"}, tabela],
        "firingTriggerId": ["1", "2"], "tagFiringOption": "ONCE_PER_EVENT",
        "consentSettings": {"consentStatus": "NEEDED", "consentType": {"type": "LIST", "list": [tpl("", "analytics_storage")]}},
    }]
    arquivo = {
        "exportFormatVersion": 2,
        "exportTime": "2026-12-24 00:00:00",
        "containerVersion": {
            "accountId": A, "containerId": C, "containerVersionId": "0",
            "container": {"accountId": A, "containerId": C, "name": "GONORTE", "publicId": "GTM-N742HXVS", "usageContext": ["WEB"]},
            "builtInVariable": [{"accountId": A, "containerId": C, "type": "EVENT", "name": "Event"}],
            "variable": variaveis, "trigger": acionadores, "tag": tags,
        },
    }
    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    SAIDA.write_text(json.dumps(arquivo, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{SAIDA.relative_to(RAIZ)}: {len(tags)} tag, {len(acionadores)} acionadores, {len(variaveis)} variáveis")


if __name__ == "__main__":
    principal()
