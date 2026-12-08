"""Gera os arquivos JSON do app a partir das fontes abertas.

Uso:
    python3 tools/gerar_dados.py PASTA_DAS_FONTES

A pasta das fontes deve conter:
    blivre/<OSIS>.json                     (midvash/bible-data, versions/pt/almeida-livre/books)
    TAGNT Mat-Jhn ... .txt, TAGNT Act-Rev ... .txt   (STEPBible-Data)
    TAHOT ... .txt (4 arquivos)             (STEPBible-Data)
    TBESG ... .txt, TBESH ... .txt          (STEPBible-Data/Lexicons)
    strongs-greek.js, strongs-hebrew.js     (openscriptures/strongs)
    ancient.jsonl                           (openbibleinfo/Bible-Geocoding-Data/data)

Fontes e licenças:
    Bíblia Livre (BLIVRE) — CC BY 4.0 BR — Diego Santos, Mario Sérgio e Marco Teles
    STEPBible Data — CC BY 4.0 — STEPBible.org / Tyndale House, Cambridge
    Bible Geocoding Data — CC BY 4.0 — OpenBible.info
    Strong's (etimologia) — domínio público — via OpenScriptures
    Glosas em português (tools/glosas_*.json) — escritas para este projeto
"""
import glob
import html
import json
import os
import re
import sys
from collections import defaultdict

LIVROS = [
    # (OSIS, nome em português, abreviação, código TAGNT)
    ("Gen", "Gênesis", "Gn", None), ("Exod", "Êxodo", "Êx", None), ("Lev", "Levítico", "Lv", None),
    ("Num", "Números", "Nm", None), ("Deut", "Deuteronômio", "Dt", None), ("Josh", "Josué", "Js", None),
    ("Judg", "Juízes", "Jz", None), ("Ruth", "Rute", "Rt", None), ("1Sam", "1 Samuel", "1Sm", None),
    ("2Sam", "2 Samuel", "2Sm", None), ("1Kgs", "1 Reis", "1Rs", None), ("2Kgs", "2 Reis", "2Rs", None),
    ("1Chr", "1 Crônicas", "1Cr", None), ("2Chr", "2 Crônicas", "2Cr", None), ("Ezra", "Esdras", "Ed", None),
    ("Neh", "Neemias", "Ne", None), ("Esth", "Ester", "Et", None), ("Job", "Jó", "Jó", None),
    ("Ps", "Salmos", "Sl", None), ("Prov", "Provérbios", "Pv", None), ("Eccl", "Eclesiastes", "Ec", None),
    ("Song", "Cânticos", "Ct", None), ("Isa", "Isaías", "Is", None), ("Jer", "Jeremias", "Jr", None),
    ("Lam", "Lamentações", "Lm", None), ("Ezek", "Ezequiel", "Ez", None), ("Dan", "Daniel", "Dn", None),
    ("Hos", "Oseias", "Os", None), ("Joel", "Joel", "Jl", None), ("Amos", "Amós", "Am", None),
    ("Obad", "Obadias", "Ob", None), ("Jonah", "Jonas", "Jn", None), ("Mic", "Miqueias", "Mq", None),
    ("Nah", "Naum", "Na", None), ("Hab", "Habacuque", "Hc", None), ("Zeph", "Sofonias", "Sf", None),
    ("Hag", "Ageu", "Ag", None), ("Zech", "Zacarias", "Zc", None), ("Mal", "Malaquias", "Ml", None),
    ("Matt", "Mateus", "Mt", "Mat"), ("Mark", "Marcos", "Mc", "Mrk"), ("Luke", "Lucas", "Lc", "Luk"),
    ("John", "João", "Jo", "Jhn"), ("Acts", "Atos", "At", "Act"), ("Rom", "Romanos", "Rm", "Rom"),
    ("1Cor", "1 Coríntios", "1Co", "1Co"), ("2Cor", "2 Coríntios", "2Co", "2Co"), ("Gal", "Gálatas", "Gl", "Gal"),
    ("Eph", "Efésios", "Ef", "Eph"), ("Phil", "Filipenses", "Fp", "Php"), ("Col", "Colossenses", "Cl", "Col"),
    ("1Thess", "1 Tessalonicenses", "1Ts", "1Th"), ("2Thess", "2 Tessalonicenses", "2Ts", "2Th"),
    ("1Tim", "1 Timóteo", "1Tm", "1Ti"), ("2Tim", "2 Timóteo", "2Tm", "2Ti"), ("Titus", "Tito", "Tt", "Tit"),
    ("Phlm", "Filemom", "Fm", "Phm"), ("Heb", "Hebreus", "Hb", "Heb"), ("Jas", "Tiago", "Tg", "Jas"),
    ("1Pet", "1 Pedro", "1Pe", "1Pe"), ("2Pet", "2 Pedro", "2Pe", "2Pe"), ("1John", "1 João", "1Jo", "1Jn"),
    ("2John", "2 João", "2Jo", "2Jn"), ("3John", "3 João", "3Jo", "3Jn"), ("Jude", "Judas", "Jd", "Jud"),
    ("Rev", "Apocalipse", "Ap", "Rev"),
]

# Nomes de lugares em português (os demais ficam como na fonte, em inglês).
LUGARES_PT = {
    "Jerusalem": "Jerusalém", "Bethlehem": "Belém", "Nazareth": "Nazaré", "Galilee": "Galileia",
    "Sea of Galilee": "Mar da Galileia", "Jordan River": "Rio Jordão", "Bethany": "Betânia",
    "Bethany beyond the Jordan": "Betânia além do Jordão", "Bethsaida": "Betsaida", "Cana": "Caná",
    "Capernaum": "Cafarnaum", "Samaria": "Samaria", "Sychar": "Sicar", "Judea": "Judeia",
    "Tiberias": "Tiberíades", "Bethesda": "Betesda", "Siloam": "Siloé", "Ephraim": "Efraim",
    "Kidron": "Cedrom", "Gabbatha": "Gabatá", "Golgotha": "Gólgota", "Aenon": "Enom", "Salim": "Salim",
    "Egypt": "Egito", "Babylon": "Babilônia", "Rome": "Roma", "Ephesus": "Éfeso", "Patmos": "Patmos",
    "Antioch": "Antioquia", "Damascus": "Damasco", "Corinth": "Corinto", "Athens": "Atenas",
    "Philippi": "Filipos", "Thessalonica": "Tessalônica", "Galatia": "Galácia", "Asia": "Ásia",
    "Macedonia": "Macedônia", "Achaia": "Acaia", "Crete": "Creta", "Cyprus": "Chipre", "Tarsus": "Tarso",
    "Caesarea": "Cesareia", "Joppa": "Jope", "Jericho": "Jericó", "Mount of Olives": "Monte das Oliveiras",
    "Gethsemane": "Getsêmani", "Emmaus": "Emaús", "Hebron": "Hebrom", "Beersheba": "Berseba",
    "Bethel": "Betel", "Shechem": "Siquém", "Mount Sinai": "Monte Sinai", "Red Sea": "Mar Vermelho",
    "Dead Sea": "Mar Morto", "Nineveh": "Nínive", "Ur": "Ur", "Haran": "Harã", "Canaan": "Canaã",
    "Moab": "Moabe", "Edom": "Edom", "Lebanon": "Líbano", "Tyre": "Tiro", "Sidon": "Sidom",
    "Mount Carmel": "Monte Carmelo", "Mount Zion": "Monte Sião", "Zion": "Sião", "Persia": "Pérsia",
    "Smyrna": "Esmirna", "Pergamum": "Pérgamo", "Thyatira": "Tiatira", "Sardis": "Sardes",
    "Philadelphia": "Filadélfia", "Laodicea": "Laodiceia", "Colossae": "Colossos", "Malta": "Malta",
    "Bethany 2": "Betânia além do Jordão", "Jordan": "Rio Jordão", "Arimathea": "Arimateia",
    "Mount Gerizim": "Monte Gerizim", "Sheep Gate": "Porta das Ovelhas", "Solomon’s Portico": "Pórtico de Salomão",
    "Euphrates River": "Rio Eufrates", "Nile River": "Rio Nilo", "Assyria": "Assíria", "Greece": "Grécia",
}


def limpar_def(texto, limite=420):
    texto = re.sub(r"<ref='[^']*'>([^<]*)</ref>", r"\1", texto)
    texto = re.sub(r"<BR\s*/?>", " ", texto, flags=re.I)
    texto = re.sub(r"<[^>]+>", "", texto)
    texto = html.unescape(texto).replace("__", "").strip()
    texto = re.sub(r"\s+", " ", texto)
    if len(texto) > limite:
        texto = texto[:limite].rsplit(" ", 1)[0] + "…"
    return texto


def strong_num(s, letra="G"):
    m = re.match(letra + r"0*(\d+)", s)
    return int(m.group(1)) if m else None


# Prefixos e sufixos hebraicos (números H9001+ do STEPBible) em português
PARTICULAS_HEB = {
    9001: "e", 9002: "e", 9003: "em", 9004: "como", 9005: "para", 9006: "de", 9007: "que", 9008: "?",
    9009: "o", 9010: "o", 9011: "para", 9012: "o", 9013: "o",
    9020: "meu", 9021: "teu", 9022: "teu", 9023: "dele", 9024: "dela", 9025: "nosso", 9026: "vosso",
    9027: "vosso", 9028: "deles", 9029: "delas", 9030: "me", 9031: "te", 9032: "te", 9033: "o", 9034: "a",
    9035: "nos", 9036: "vos", 9037: "vos", 9038: "os", 9039: "as",
}


def traduzir_derivacao(txt):
    """Resume em português a etimologia do Strong (campo 'derivation')."""
    t = (txt or "").lower()
    refs = re.findall(r"\b([GH])(\d+)\b", txt or "")
    raiz = [f"{l}{int(n)}" for l, n in refs]
    if "primitive root" in t:
        tipo = "raiz primitiva: não deriva de outra palavra hebraica"
    elif re.search(r"primary (word|verb|preposition|particle)|a primary", t):
        tipo = "palavra primária: uma das raízes do grego"
    elif "of hebrew origin" in t:
        tipo = "de origem hebraica"
    elif "chaldee" in t and not raiz:
        tipo = "de origem aramaica"
    elif "corresponding to" in t:
        tipo = "correspondente aramaico de"
    elif "foreign origin" in t or "egyptian" in t or "latin" in t or "persian" in t:
        tipo = "de origem estrangeira"
    elif "uncertain" in t and not raiz:
        tipo = "origem incerta"
    elif len(raiz) > 1 and " and " in t:
        tipo = "palavra composta de"
    elif raiz:
        tipo = "deriva de"
    else:
        tipo = ""
    return tipo, raiz


def carregar_strongs(caminho):
    with open(caminho, encoding="utf-8") as f:
        txt = f.read()
    return json.loads(txt[txt.index("{"):txt.rindex("}") + 1])


def main(fontes):
    saida = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
    for sub in ("biblia", "original", "lexico", "lugares"):
        os.makedirs(os.path.join(saida, sub), exist_ok=True)
    pasta_tools = os.path.dirname(os.path.abspath(__file__))
    with open(os.path.join(pasta_tools, "glosas_grego.json"), encoding="utf-8") as f:
        glosa_g = {int(k): v for k, v in json.load(f).items()}
    with open(os.path.join(pasta_tools, "glosas_hebraico.json"), encoding="utf-8") as f:
        glosa_h = {int(k): v for k, v in json.load(f).items()}
    with open(os.path.join(pasta_tools, "glosas_extra.json"), encoding="utf-8") as f:
        for k, v in json.load(f).items():
            (glosa_g if k[0] == "G" else glosa_h)[int(k[1:])] = v

    # 1. Texto bíblico (BLIVRE)
    livros_info = []
    for osis, nome, abrev, _ in LIVROS:
        with open(os.path.join(fontes, "blivre", osis + ".json"), encoding="utf-8") as f:
            livro = json.load(f)
        caps = sorted(livro["chapters"], key=lambda c: c["chapter"])
        texto = [[v["text"] for v in sorted(c["verses"], key=lambda v: v["number"])] for c in caps]
        with open(os.path.join(saida, "biblia", osis + ".json"), "w", encoding="utf-8") as f:
            json.dump(texto, f, ensure_ascii=False, separators=(",", ":"))
        livros_info.append({"id": osis, "nome": nome, "abrev": abrev,
                            "t": livro["testament"], "caps": len(texto),
                            "lingua": "grego" if livro["testament"] == "NT" else "hebraico"})
    with open(os.path.join(saida, "livros.json"), "w", encoding="utf-8") as f:
        json.dump(livros_info, f, ensure_ascii=False, indent=1)

    # Cada palavra: [original, transliteração, strong, morfologia, inglês no contexto, português]
    por_livro = defaultdict(lambda: defaultdict(list))
    contagem = defaultdict(int)
    usados = set()

    # 2a. Grego (TAGNT), só palavras presentes no Textus Receptus (base da BLIVRE)
    tag2osis = {t: o for o, _, _, t in LIVROS if t}
    for arq in sorted(glob.glob(os.path.join(fontes, "TAGNT*.txt"))):
        with open(arq, encoding="utf-8") as f:
            for linha in f:
                m = re.match(r"^([1-3]?[A-Za-z]{2,3})\.(\d+)\.(\d+)[^#\t]*#\d+=", linha)
                if not m:
                    continue
                cols = linha.rstrip("\n").split("\t")
                if len(cols) < 9 or "TR" not in cols[5]:
                    continue
                osis = tag2osis.get(m.group(1))
                if not osis:
                    continue
                gm = re.match(r"(.+?)\s*\((.+)\)\s*$", cols[1].strip())
                grego, translit = (gm.group(1), gm.group(2)) if gm else (cols[1].strip(), "")
                strong_morf = cols[3].split("=")
                morf = strong_morf[1].strip() if len(strong_morf) > 1 else ""
                n = strong_num(strong_morf[0].strip())
                chave = f"{int(m.group(2))}:{int(m.group(3))}"
                por_livro[osis][chave].append([grego, translit, f"G{n}" if n else "", morf, cols[2].strip(),
                                               glosa_g.get(n, "")])
                if n:
                    contagem[f"G{n}"] += 1
                    usados.add(f"G{n}")

    # 2b. Hebraico (TAHOT)
    heb2osis = {"Gen": "Gen", "Exo": "Exod", "Lev": "Lev", "Num": "Num", "Deu": "Deut", "Jos": "Josh",
                "Jdg": "Judg", "Rut": "Ruth", "1Sa": "1Sam", "2Sa": "2Sam", "1Ki": "1Kgs", "2Ki": "2Kgs",
                "1Ch": "1Chr", "2Ch": "2Chr", "Ezr": "Ezra", "Neh": "Neh", "Est": "Esth", "Job": "Job",
                "Psa": "Ps", "Pro": "Prov", "Ecc": "Eccl", "Sng": "Song", "Isa": "Isa", "Jer": "Jer",
                "Lam": "Lam", "Ezk": "Ezek", "Dan": "Dan", "Hos": "Hos", "Jol": "Joel", "Amo": "Amos",
                "Oba": "Obad", "Jon": "Jonah", "Mic": "Mic", "Nam": "Nah", "Hab": "Hab", "Zep": "Zeph",
                "Hag": "Hag", "Zec": "Zech", "Mal": "Mal"}
    for arq in sorted(glob.glob(os.path.join(fontes, "TAHOT*.txt"))):
        with open(arq, encoding="utf-8") as f:
            for linha in f:
                m = re.match(r"^([1-3]?[A-Za-z]{2,3})\.(\d+)\.(\d+)[^#\t]*#\d+=", linha)
                if not m:
                    continue
                cols = linha.rstrip("\n").split("\t")
                if len(cols) < 6:
                    continue
                osis = heb2osis.get(m.group(1))
                if not osis or int(m.group(3)) == 0:
                    continue
                hebraico = re.sub(r"[/\\]", "", cols[1]).strip()
                translit = re.sub(r"[./\\]", "", cols[2]).strip().lower()
                partes = re.split(r"[/\\]", cols[4])
                principal, antes, depois, visto = None, [], [], False
                for parte in partes:
                    num = strong_num(parte.strip("{} "), "H")
                    if num is None:
                        continue
                    if parte.strip().startswith("{"):
                        principal, visto = num, True
                    elif num in PARTICULAS_HEB:
                        (depois if visto else antes).append(PARTICULAS_HEB[num])
                if principal is None:
                    continue
                pt = glosa_h.get(principal, "")
                glosa = " ".join(antes + [pt] + depois).strip() if pt else ""
                chave = f"{int(m.group(2))}:{int(m.group(3))}"
                por_livro[osis][chave].append([hebraico, translit, f"H{principal}", cols[5].strip(),
                                               cols[3].strip(), glosa])
                contagem[f"H{principal}"] += 1
                usados.add(f"H{principal}")

    for osis, versos in por_livro.items():
        with open(os.path.join(saida, "original", osis + ".json"), "w", encoding="utf-8") as f:
            json.dump(versos, f, ensure_ascii=False, separators=(",", ":"))

    # 3. Léxicos (TBESG e TBESH) + etimologia (Strong, via OpenScriptures)
    strongs = {}
    for nome_arq in ("strongs-greek.js", "strongs-hebrew.js"):
        strongs.update({re.sub(r"^([GH])0*", r"\1", k): v
                        for k, v in carregar_strongs(os.path.join(fontes, nome_arq)).items()})
    # inclui as raízes (e as raízes das raízes) mesmo que não apareçam no texto
    pendentes = list(usados)
    todos = set(usados)
    while pendentes:
        k = pendentes.pop()
        _, raizes = traduzir_derivacao(strongs.get(k, {}).get("derivation", ""))
        for r in raizes:
            if r not in todos:
                todos.add(r)
                pendentes.append(r)

    verbetes = {}
    for padrao, letra in (("TBESG*.txt", "G"), ("TBESH*.txt", "H")):
        with open(glob.glob(os.path.join(fontes, padrao))[0], encoding="utf-8") as f:
            for linha in f:
                cols = linha.rstrip("\n").split("\t")
                if len(cols) < 8 or not re.match(rf"^{letra}\d+[A-Za-z]?$", cols[0]):
                    continue
                k = f"{letra}{strong_num(cols[0], letra)}"
                if k not in todos or k in verbetes:
                    continue
                verbetes[k] = {"l": cols[3], "t": cols[4].replace(".", ""), "g": re.sub(r"^[:\s]+", "", cols[6]),
                               "d": limpar_def(cols[7])}
    for k in todos:
        s_ = strongs.get(k, {})
        v = verbetes.setdefault(k, {"l": s_.get("lemma", ""), "t": s_.get("translit") or s_.get("xlit", ""),
                                    "g": (s_.get("kjv_def") or "").split(",")[0].strip(),
                                    "d": limpar_def(s_.get("strongs_def", ""))})
        num = int(k[1:])
        pt = (glosa_g if k[0] == "G" else glosa_h).get(num)
        if pt:
            v["p"] = pt
        v["n"] = contagem.get(k, 0)
        tipo, raizes = traduzir_derivacao(s_.get("derivation", ""))
        if tipo:
            v["e"] = tipo
        if raizes:
            v["r"] = raizes
        orig = (s_.get("derivation") or "").strip(" ;")
        if orig:
            v["o"] = limpar_def(orig, 240)

    blocos = defaultdict(dict)
    for k, v in verbetes.items():
        blocos[f"{k[0].lower()}{int(k[1:]) // 500}"][k] = v
    for b, itens in blocos.items():
        with open(os.path.join(saida, "lexico", f"{b}.json"), "w", encoding="utf-8") as f:
            json.dump(itens, f, ensure_ascii=False, separators=(",", ":"))

    # 4. Lugares (OpenBible geocoding)
    lugares = defaultdict(list)
    with open(os.path.join(fontes, "ancient.jsonl"), encoding="utf-8") as f:
        for linha in f:
            d = json.loads(linha)
            ids = d.get("identifications") or []
            if not ids or not ids[0].get("resolutions"):
                continue
            lonlat = ids[0]["resolutions"][0].get("lonlat")
            if not lonlat:
                continue
            lon, lat = (float(x) for x in lonlat.split(","))
            nota = (ids[0].get("score") or {}).get("time_total", 0)
            conf = "alta" if nota >= 700 else "média" if nota >= 300 else "baixa"
            fid = d["friendly_id"]
            base = re.sub(r" \d+$", "", fid)
            nome = LUGARES_PT.get(fid) or LUGARES_PT.get(base, base)
            refs = defaultdict(list)
            for v in d.get("verses") or []:
                partes = v["osis"].split(".")
                if len(partes) == 3:
                    refs[partes[0]].append(f"{partes[1]}:{partes[2]}")
            for osis, vs in refs.items():
                lugares[osis].append({"id": d["id"], "nome": nome, "lat": round(lat, 4), "lng": round(lon, 4),
                                      "conf": conf, "v": vs})
    for osis, itens in lugares.items():
        with open(os.path.join(saida, "lugares", osis + ".json"), "w", encoding="utf-8") as f:
            json.dump(itens, f, ensure_ascii=False, separators=(",", ":"))

    print(f"{len(livros_info)} livros, {len(por_livro)} livros com texto original, "
          f"{len(verbetes)} verbetes, {len(lugares)} livros com lugares")


if __name__ == "__main__":
    main(sys.argv[1])
