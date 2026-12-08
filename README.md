# Estudo Bíblico

App de devocional e estudo da Bíblia com interface em estilo HUD (painel futurista). Funciona no navegador do celular ou do computador, pode ser instalado como app (PWA) e guarda as anotações no próprio aparelho.

Site: https://viniverk.github.io/estudosbiblicos/

## O que tem

| Tela | O que faz |
| --- | --- |
| **Hoje** | Versículo e devocional do dia, sequência de dias, progresso no plano de João |
| **Bíblia** | Os 66 livros na Bíblia Livre, modo interlinear com o hebraico (AT) e o grego (NT), marcações em 3 cores, marcar capítulo como lido |
| **Camadas** | Toque num versículo e abra: Original (palavra hebraica ou grega, significado em português, Strong, morfologia, etimologia com a árvore de raízes, léxico, onde mais aparece), Contexto, Lugares, Doutrina e Notas |
| **Estudar** | Doutrinas (Cristologia, Trindade, Bibliologia) com textos-base e visões das tradições, e os Credos Apostólico e Niceno ligados aos versículos |
| **Mapa** | Lugares de cada capítulo num mapa escuro, com o grau de confiança da localização |
| **Eu** | Estatísticas, anotações, backup (exportar/importar) |

## Estrutura

```
index.html            página única
css/estilo.css        visual HUD
js/app.js             toda a lógica (telas, roteador, dados salvos)
sw.js                 funcionamento offline
data/                 dados gerados (não editar à mão, exceto data/conteudo)
data/conteudo/        textos escritos à mão: devocionais, doutrinas, credos, contexto
tools/gerar_dados.py  script que gera data/ a partir das fontes abertas
tools/glosas_*.json   tradução em português das palavras hebraicas e gregas (pode completar!)
```

## Como adicionar conteúdo

- **Devocional:** acrescente um item em `data/conteudo/devocionais.json` (o app roda um por dia, em ciclo).
- **Doutrina:** acrescente em `data/conteudo/doutrinas.json`. As referências usam o formato `Livro.capítulo.versículo` com o código OSIS em inglês (ex.: `John.3.16`, `Rom.8.1`).
- **Contexto de um livro:** acrescente em `data/conteudo/contexto.json` usando o código do livro como chave.

## Testar no computador

```
python3 -m http.server 8000
```

Abra http://localhost:8000.

## Fontes e licenças

- Texto bíblico: **Bíblia Livre (BLIVRE)** © 2018 Diego Santos, Mario Sérgio e Marco Teles — [CC BY 4.0 BR](http://creativecommons.org/licenses/by/4.0/br/), via [midvash/bible-data](https://github.com/midvash/bible-data)
- Hebraico (TAHOT), grego (TAGNT), morfologia e léxicos (TBESH, TBESG): **[STEPBible.org](https://github.com/STEPBible/STEPBible-Data)** / Tyndale House, Cambridge — CC BY 4.0
- Etimologia (derivação de Strong): domínio público, via **[OpenScriptures](https://github.com/openscriptures/strongs)**
- Glosas em português (`tools/glosas_*.json`): escritas para este projeto, cobrindo ~85% das palavras do texto
- Lugares: **[OpenBible.info Bible Geocoding Data](https://github.com/openbibleinfo/Bible-Geocoding-Data)** — CC BY 4.0
- Mapa: © OpenStreetMap, © CARTO; biblioteca [Leaflet](https://leafletjs.com)
