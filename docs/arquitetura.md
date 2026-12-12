# Arquitetura do ExploreEdu

## Princípio de desenho

O ExploreEdu foi construído como uma aplicação estática e orientada a dados. A análise acontece no navegador: os arquivos Parquet são carregados pelo DuckDB-Wasm e as consultas SQL retornam os agregados que alimentam filtros, gráficos, tabelas e comparações.

Essa escolha reduz a necessidade de backend no protótipo, facilita a publicação em hospedagem estática e mantém a lógica de consulta visível no código. Em contrapartida, ela é adequada apenas para um volume de dados compatível com o navegador e não substitui um ambiente de governança para dados sensíveis ou atualização produtiva.

## Fluxo de dados

```mermaid
flowchart LR
    A[Insumos sintéticos<br/>educação, demografia, RAIS e Caged] --> B[Bronze<br/>NDJSON]
    B --> C[Silver<br/>qualidade, chaves e saldo]
    C --> D[Gold<br/>dimensões e fatos Parquet]
    E[Censo ES 2023 RS] --> F[Parquet de curso / IES / município / modalidade]
    D --> G[frontend/public/data]
    F --> G
    G --> H[DuckDB-Wasm]
    H --> I[Consultas SQL]
    I --> J[Componentes React]
```

## Camadas

| Camada | Responsabilidade | Formato |
|---|---|---|
| Bronze | Preservar o insumo sintético de origem | NDJSON |
| Silver | Validar chaves, nulos, integridade referencial e derivar saldo | Parquet |
| Gold | Disponibilizar dimensões e fatos para consumo analítico | Parquet |
| Publicação | Copiar os dados de consulta e ativos para a aplicação | Parquet, JSON, SVG |
| Experiência | Filtrar, agregar, visualizar, comparar e registrar estudos | React/TypeScript |

## Modelo de consumo

O modelo dimensional usa `dim_municipio`, `dim_tempo` e `dim_area_formacao` compartilhadas pelas tabelas de fatos. A granularidade é preservada antes das junções para impedir multiplicação de medidas. Consulte [modelo.md](modelo.md) para o dicionário de tabelas e ressalvas.

## Fronteiras metodológicas

Os dados do Censo 2023 e os indicadores sintéticos não devem ser fundidos como se possuíssem a mesma natureza ou periodicidade. O produto os coloca lado a lado como evidências complementares. O painel explicita que:

- oferta educacional não prova empregabilidade;
- movimentação formal do setor não identifica emprego de egressos;
- score territorial é um mecanismo de priorização, não uma recomendação automática;
- validações externas continuam necessárias antes de uma decisão de oferta.

## Evolução recomendada

Uma versão produtiva deveria mover a preparação para uma esteira agendada, adotar uma camada de dados governada, versionar cada atualização de fonte e expor uma API ou camada semântica para o frontend. Também exigiria política de acesso, monitoramento de qualidade, documentação de linhagem e validação das relações curso–ocupação–CNAE com especialistas.
