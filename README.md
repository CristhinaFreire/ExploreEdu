# ExploreEdu Data Intelligence

> Uma aplicação analítica para investigar a relação entre oferta de educação superior, território e sinais do mercado de trabalho no Rio Grande do Sul.

O **ExploreEdu** apoia a formulação de hipóteses para portfólio educacional. Ele conecta indicadores territoriais, dados de oferta de cursos, modalidades de ensino e sinais de movimentação do emprego em uma jornada única de análise.

O objetivo não é recomendar automaticamente a abertura de um curso. O objetivo é tornar a investigação comparável, rastreável e metodologicamente explícita antes de uma decisão.

## O que a aplicação responde

- Onde estão os territórios com maior potencial para investigar uma oportunidade educacional?
- Como um curso se comporta em oferta, vagas, matrículas e concluintes nas modalidades presencial e EaD?
- Quais atividades econômicas e CNAEs podem estar associados à formação analisada?
- Como admissões, desligamentos, vínculos formais e saldo do emprego variam entre municípios?
- Como comparar dois municípios com os mesmos critérios, ano, área e curso selecionado?

## Jornada de análise

```mermaid
flowchart LR
    A[Definir curso e recorte] --> B[Investigar oferta educacional]
    B --> C[Ler território e demografia]
    C --> D[Analisar sinal de trabalho]
    D --> E[Comparar municípios]
    E --> F[Priorizar hipótese]
    F --> G[Registrar estudo e decisão]
```

## Módulos do produto

| Módulo | Papel na análise |
|---|---|
| Visão geral | Apresenta o recorte, os principais indicadores e o mapa municipal do RS. |
| Mercado educacional | Relaciona oferta, IES, vagas, matrículas e concluintes. |
| Cursos & IES | Analisa cada curso do Censo 2023 por modalidade, série histórica demonstrativa e instituições. |
| Demografia | Contextualiza população, público de 18 a 24 anos e renda. |
| Mercado de trabalho | Conecta curso a atividades econômicas/CNAEs e mostra vínculos, admissões e desligamentos por município. |
| Oportunidades | Permite explicitar pesos de priorização para público, contratação e oferta relativa. |
| Comparador | Constrói uma leitura guiada entre dois municípios, com diferenças, sinais e próximos passos. |
| Leitura assistida | Expõe regras e ressalvas para integrar evidências sem automatizar a decisão. |
| Meus estudos | Registra hipótese, evidências, recomendação e exporta o resultado em CSV ou PDF. |
| Catálogo | Documenta indicadores, grãos e definições usadas no protótipo. |

## Arquitetura

```mermaid
flowchart TB
    subgraph Fontes[Fontes e insumos]
        Censo[Censo da Educação Superior 2023<br/>recorte oficial RS]
        Sinteticos[Dados territoriais e de trabalho<br/>sintéticos para demonstração]
        Malha[Malha municipal do RS]
    end
    subgraph Preparacao[Preparação local]
        Bronze[Bronze<br/>NDJSON de origem]
        Silver[Silver<br/>validação e padronização]
        Gold[Gold<br/>Parquet dimensional]
        Censo --> Gold
        Sinteticos --> Bronze --> Silver --> Gold
        Malha --> Mapa[SVG/JSON municipal]
    end
    subgraph Aplicacao[Aplicação estática React + TypeScript]
        Publico[Parquets e ativos públicos]
        DuckDB[DuckDB-Wasm no navegador]
        UI[Interface analítica<br/>Recharts + filtros + estudos locais]
        Gold --> Publico --> DuckDB --> UI
        Mapa --> UI
    end
    UI --> Cloudflare[Cloudflare Pages / Workers]
```

O desenho detalhado das camadas, do modelo dimensional e das premissas está em [docs/arquitetura.md](docs/arquitetura.md) e [docs/modelo.md](docs/modelo.md).

## Dados e transparência metodológica

O repositório combina duas naturezas de dados:

- **Censo da Educação Superior 2023 (Inep):** o módulo de cursos e IES usa o recorte do Rio Grande do Sul no grão curso/IES/município de oferta/modalidade.
- **Indicadores territoriais e de trabalho:** os dados de 2020 a 2025 são sintéticos e foram criados para demonstração acadêmica da jornada analítica.

Por isso, os indicadores de trabalho não são taxa de emprego de egressos. A associação entre formação e setor/CNAE é uma hipótese de aderência para orientar investigação. Ela deve ser validada com fontes de mercado, dados institucionais, concorrência e viabilidade pedagógica.

## Tecnologias

`React` · `TypeScript` · `Vite` · `DuckDB-Wasm` · `Parquet` · `Recharts` · `Python` · `Cloudflare`

## Executar localmente

Pré-requisitos: Node.js 22 ou 24 e Python 3.12 no Windows.

```bat
scripts\instalar.bat
scripts\gerar_dados.bat
scripts\iniciar.bat
```

Para verificar dados e gerar a distribuição:

```bat
scripts\testar.bat
scripts\build.bat
```

O build é produzido em `frontend/dist`. Para testar a versão compilada, execute `scripts\abrir_build.bat` e abra `http://127.0.0.1:4173`.

## Estrutura do repositório

```text
ExploreEdu/
├── data/                 # camadas bronze, silver e gold
├── data_engineering/     # ingestão, transformação e geração do mapa
├── docs/                 # arquitetura, modelo e metodologia
├── frontend/             # aplicação React/Vite e ativos públicos
├── scripts/              # automações de instalação, build e testes
└── tests/                # verificações de dados e navegação
```

## Publicação

A aplicação é estática. No Cloudflare Pages, use `frontend` como diretório raiz, `npm run build` como comando de build e `dist` como diretório de saída. Para upload manual, publique o conteúdo de `frontend/dist` depois do build.

## Limitações conhecidas

- O período 2020–2025 dos indicadores territoriais e de trabalho é demonstrativo.
- A série histórica apresentada por área não deve ser interpretada como série oficial do curso individual.
- A ligação curso–CNAE é curada como hipótese analítica; não rastreia egressos individualmente.
- Estudos são salvos apenas no armazenamento local do navegador, sem persistência compartilhada.

## Licença e uso

Projeto acadêmico e demonstrativo. Antes de adotar os resultados em decisão operacional, substitua os indicadores sintéticos por fontes oficiais e institucionais verificadas.
