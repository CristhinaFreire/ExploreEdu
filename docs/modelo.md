# Modelo e qualidade

Bronze preserva os registros de origem gerados com semente 413 em NDJSON. Silver relê os dados, ordena pela chave, valida unicidade, nulos e integridade referencial e deriva o saldo. Gold publica as dimensões e fatos em Parquet. O frontend registra os arquivos locais no worker DuckDB-Wasm e executa as consultas SQL no navegador.

| Tabela | Grão | Medidas ou atributos |
|---|---|---|
| dim_municipio | Município | Código, nome e coordenadas aproximadas |
| dim_tempo | Ano | 2020 a 2025 |
| dim_area_formacao | Área | Tecnologia, Saúde, Gestão e Engenharias com setores associados para fins didáticos |
| fat_demografia | Município e ano | População, jovens de 18 a 24 anos, renda mensal média sintética |
| fat_educacao | Município, ano e área | Ofertas, presenças institucionais, vagas, matrículas e concluintes |
| fat_rais | Município, ano e área | Estoque de vínculos e remuneração média |
| fat_caged | Município, ano e área | Admissões, desligamentos e saldo anual |

As dimensões são compartilhadas conforme o grão. A consulta agrega cada fato antes da junção para impedir a duplicação da população. O vínculo área–setor é uma simplificação sintética, sem equivalência oficial com CBO ou CNAE. Presenças institucionais podem contar uma instituição em áreas diferentes. A taxa de contratação usa admissões sobre vínculos no mesmo ano como sinal para exploração. O score usa pesos fixos, arredondamento para duas casas e empate por nome. Seu cálculo está exposto na interface e no SQL.

Limitações do recorte: sem cruzamento com dados reais, sem série mensal de movimentações, sem limites municipais no mapa e sem persistência compartilhada de estudos.
