"""A equipe do aeroporto: cada página tem um funcionário só dela, que atende no guichê (calculadoras), responde às
dúvidas e se despede na chamada final. gerar_site.py chama com_equipe(). Artigos e cartões revezam a equipe pelo endereço."""
import re
import zlib

from cenas import A, B, CLARA, ESCURA, MEDIA, O, R, T, V, circ, gente, linha, nuvem, ret, AVIAO

CIMA, FRENTE, LADO = "M13-62L37-84", "M13-62L38-54", "M-13-62L-25-40"
G, P2 = "#1a120c", "#5b3a1e"
# objeto na mão direita levantada (37,-84)
OBJ = {
    "sinal": ret(28, -116, 18, 34, O, 6) + ret(34, -86, 6, 12, "#102442", 2), "fone": ret(31, -106, 14, 25, "#0b1526", 3) + ret(33, -103, 10, 17, "#5fe592", 1),
    "lupa": circ(42, -100, 13, "#cfe3f5") + circ(42, -100, 13, "none", ' stroke="#ffc83d" stroke-width="4"'), "mapa": ret(20, -114, 36, 27, B, 2) + linha("M26-94l8-10 7 5 9-10", R, 3),
    "moeda": circ(40, -99, 14, "#ffc83d") + f'<text x="40" y="-94" font-size="13" font-weight="800" text-anchor="middle" fill="#102442">R$</text>', "cartao": f'<g transform="rotate(-10 40 -98)">{ret(22, -110, 38, 25, "#1d4a7d", 4)}{ret(27, -104, 8, 6, "#ffd98a", 1)}</g>',
    "livro": ret(24, -112, 30, 27, R, 3) + ret(28, -107, 22, 4, B, 1), "prancheta": ret(24, -116, 30, 35, B, 3) + linha("M30-104h18M30-96h18M30-88h11", "#8fa6c4", 3), "apito": ret(34, -94, 16, 11, "#ffc83d", 5),
    "bandeira": linha("M37-82v-40", "#dbe6f6", 3) + '<path d="M38-122h34l-9 10 9 10H38z" fill="#ffc83d"/>', "etiqueta": '<path d="M26-112h24l10 12-10 12H26z" fill="#ffc83d"/>' + circ(49, -100, 3, "#102442"), "jornal": ret(20, -112, 40, 29, B, 2) + ret(25, -107, 30, 5, "#102442", 1) + linha("M25-96h30M25-90h20", "#8fa6c4", 2),
    "chave": linha("M37-82v-22", "#dbe6f6", 6) + circ(37, -110, 9, "none", ' stroke="#dbe6f6" stroke-width="6"'), "suco": ret(31, -104, 15, 21, "#ffc83d", 3) + linha("M40-104l6-13", R, 3),
}
# página: (cor da roupa, pele, cabelo, chapéu, objeto, lugar, fala nas dúvidas, fala no guichê, título do recibo)
EQUIPE = {
    "/": ("#2c5fa8", CLARA, P2, "quepe", "bandeira", "Balcão da companhia", "Pode perguntar. Embarcar com dúvida não dá.", "", ""),
    "/go-whats/": ("#1f9d63", MEDIA, G, "fone", "fone", "Central de mensagens", "Aqui ninguém fica no “visualizado”. Manda.", "", ""),
    "/recursos/": (B, CLARA, P2, "quepe", "chave", "Cabine", "", "", ""),
    "/sobre/": (O, CLARA, "#102442", "", "sinal", "Pátio", "", "", ""),
    "/planos/": ("#3a4fc0", ESCURA, G, "quepe", "cartao", "Comissária de bordo", "Antes de apertar o cinto, tire a dúvida do preço.", "", ""),
    "/contato/": (T, CLARA, P2, "fone", "apito", "Torre de controle", "", "Torre na escuta. Informe a situação e para onde quer ir.", ""),
    "/para-viajantes/": (R, ESCURA, G, "palha", "suco", "Quiosque da praia", "Pé na areia e dúvida resolvida. Qual é a sua?", "", ""),
    "/para-agencias/": (O, CLARA, P2, "", "prancheta", "Check-in da agência", "Dúvida parada na fila custa venda. Próxima!", "", ""),
    "/para-milheiros/": (B, MEDIA, G, "capacete", "etiqueta", "Esteira de milhas", "Lote sem etiqueta não embarca. Dúvida também não.", "", ""),
    "/comecar-com-milhas/": (T, CLARA, P2, "", "mapa", "Primeiro embarque", "Todo mundo já teve um primeiro voo. Pergunte sem vergonha.", "", ""),
    "/viagens-em-grupo/": (V, MEDIA, G, "", "bandeira", "Guia do grupo", "Sigam a bandeirinha! Alguém ficou com dúvida?", "Conte quantos vão e para onde. Eu cuido da fila.", ""),
    "/golpes-de-milhas/": ("#3b4a66", ESCURA, G, "quepe", "lupa", "Inspeção de ofertas", "Pare na inspeção. É aqui que o golpe fica.", "Coloque a oferta na esteira. Vamos ver o que aparece no raio-x.", "LAUDO DO RAIO-X"),
    "/seguranca/": (A, CLARA, "#102442", "quepe", "prancheta", "Controle de segurança", "Procedimento padrão: perguntar antes de pagar.", "", ""),
    "/duvidas/": (V, CLARA, P2, "", "livro", "Balcão de informações", "É o meu trabalho: nenhuma pergunta é boba.", "", ""),
    "/vender-milhas/": ("#12804a", MEDIA, G, "", "moeda", "Compra-se milhas", "Antes de vender, pergunte. Depois não tem volta.", "Coloque o lote no balcão. Vamos ver se dá lucro.", "RECIBO DA VENDA"),
    "/comprar-milhas/": ("#c2478c", CLARA, P2, "", "etiqueta", "Loja de milhas", "Não leve nada sem perguntar o preço.", "Milhas ou dinheiro? Passe no caixa e compare.", "CUPOM DA LOJA"),
    "/cartoes/": (O, ESCURA, G, "", "cartao", "Sala VIP", "Sente-se. Cartão bom se escolhe sem pressa.", "", ""),
    "/calculadora-valor-da-milha/": (T, CLARA, P2, "", "moeda", "Casa de câmbio", "Milha também tem cotação. O que quer saber?", "Quantas milhas vamos trocar por reais?", "RECIBO DE CÂMBIO"),
    "/conversor-de-moedas/": (A, ESCURA, G, "", "moeda", "Câmbio internacional", "O IOF assusta menos quando alguém explica.", "Passe a moeda pelo vidro. Eu devolvo em reais, com IOF.", "COMPROVANTE DE CÂMBIO"),
    "/calculadora-custo-do-milheiro/": (O, CLARA, "#102442", "capacete", "etiqueta", "Balança de bagagem", "Pesou mais do que esperava? Eu explico.", "Suba a compra na balança. Vamos ver quanto pesa cada mil.", "ETIQUETA DE PESO"),
    "/calculadora-preco-passagem-milhas/": ("#6a5be0", MEDIA, G, "quepe", "etiqueta", "Bilheteria", "Bilhete emitido não volta. Pergunte antes.", "Próximo! Me passe as milhas e eu imprimo o seu preço.", "BILHETE DE PREÇO"),
    "/simulador-transferencia-bonificada/": (R, MEDIA, G, "capacete", "chave", "Posto de bônus", "Conferir o tanque antes de transferir é de graça.", "Encoste. Quantos pontos vamos abastecer com bônus?", "NOTA DO ABASTECIMENTO"),
    "/planilha-de-milhas/": (T, ESCURA, G, "capacete", "prancheta", "Hangar de manutenção", "Alguma fórmula fazendo barulho? Eu olho.", "", ""),
    "/carteira-de-milhas/": (V, CLARA, P2, "", "jornal", "Pregão do portão", "Dúvida também é ativo. Qual é a sua?", "Abriu o pregão! Liste os seus saldos.", "POSIÇÃO DA CARTEIRA"),
    "/controle-de-milhas/": (A, CLARA, "#102442", "quepe", "apito", "Fila por titular", "Um CPF de cada vez. Uma dúvida também.", "", ""),
    "/gestao-de-milhas/": ("#2f86c4", ESCURA, G, "fone", "sinal", "Centro de comando", "Todos os painéis ligados. O que falta ver?", "", ""),
    "/claude/": ("#d97757", CLARA, P2, "fone", "fone", "Assento do copiloto", "O robô calcula. Eu explico como ele embarca.", "", ""),
    "/blog/": (R, CLARA, "#8a8f98", "", "jornal", "Banca de revistas", "", "", ""),
    "/blog/promocoes/": (O, ESCURA, G, "", "jornal", "Painel de ofertas", "Promoção boa acaba. Dúvida, resolva agora.", "", ""),
}
REVEZA = [k for k in EQUIPE if k not in ("/golpes-de-milhas/", "/claude/", "/blog/promocoes/")]


def pessoa(p: str, e: float = 1.0, x: int = 0, y: int = 0) -> str:
    cor, pele, cab, chapeu, obj, *_r = EQUIPE[p]
    return gente(x, cor, pele, cab, esq=LADO, dir=CIMA, chapeu=chapeu, mao=OBJ[obj], e=e, y=y)


def svg(vb: str, classe: str, s: str) -> str:
    return f'<svg class="{classe}" viewBox="{vb}" aria-hidden="true"><g stroke-linecap="round" stroke-linejoin="round">{s}</g></svg>'


def arte_final(p: str) -> str:
    """Portão final: a pista à noite, a pessoa da página acena e o avião sobe."""
    luzes = "".join(circ(x, 246, 4, c) for x, c in zip(range(20, 440, 42), ["#ffc83d", "#5fe592"] * 6))
    estrelas = "".join(circ(x, y, r, "#fff", ' opacity=".7"') for x, y, r in ((36, 30, 2), (96, 64, 1.5), (160, 24, 2), (228, 58, 1.5), (300, 18, 2), (400, 92, 2), (420, 30, 1.5), (70, 112, 1.5)))
    rastro = linha("M150 190C230 176 280 140 326 92", "#fff", 3, ' stroke-dasharray="2 12" opacity=".7"')
    av = f'<g class="fim-av"><path transform="translate(312 44) rotate(-32) scale(4)" fill="#fff" d="{AVIAO}"/></g>'
    lugar = EQUIPE[p][5].upper()
    placa = ret(24, 76, max(118, len(lugar) * 9.4 + 22), 30, "#ffc83d", 6) + f'<text x="35" y="96" font-size="13" font-weight="800" fill="#102442">{lugar}</text>' + linha("M44 106v124", "#8fa6c4", 5)
    return svg("0 0 440 270", "fim-arte", estrelas + nuvem(214, 96, 1.5, .25) + rastro + av + placa + ret(0, 230, 440, 40, "#060d19", 0) + luzes + pessoa(p, 1.3, 128, 246) + f'<g transform="translate(196 246)">{ret(-19, -44, 38, 40, O, 7)}{linha("M-8-44v-15h16v15", "#dbe6f6", 4)}{circ(-11, -2, 4, "#dbe6f6")}{circ(11, -2, 4, "#dbe6f6")}</g>')


def com_equipe(conteudo: str, caminho: str) -> str:
    """Conteúdo com a pessoa da página nas dúvidas, no guichê e na chamada final."""
    p = caminho if caminho in EQUIPE else REVEZA[zlib.crc32(caminho.encode()) % len(REVEZA)]
    *_r, lugar, fala, guiche, recibo = EQUIPE[p]
    if 'class="faq"' in conteudo:
        fala = fala or "Ficou alguma dúvida? Estou aqui."
        cab = (f'<div class="fq-cab">{svg("-52 -130 120 130", "fq-p", pessoa(p))}<div class="fq-fala"><small>{lugar}</small><b>{fala}</b></div></div>')
        conteudo = conteudo.replace('<div class="faq"', cab + '<div class="faq"', 1)
    if guiche:
        conteudo = re.sub(r'(<form class="cform[^>]*>)', lambda m: f'{m.group(1)}<div class="guiche">{svg("-52 -130 120 104", "gu-p", pessoa(p))}<div><small>{lugar}</small><b>{guiche}</b></div></div>', conteudo, count=1)
    if recibo:
        conteudo = re.sub(r'<div class="channels"', f'<div class="channels recibo" data-recibo="{recibo}"', conteudo)
    return conteudo.replace("{{arte_final}}", arte_final(p))
