# ExploreEdu Data Intelligence

Protótipo acadêmico para explorar oferta de cursos e sinais de mercado em 12 municípios do Rio Grande do Sul entre 2020 e 2025. Todas as medidas são simuladas. Consulte o catálogo e a metodologia antes de interpretar os resultados.

## Rodar em Windows

1. Extraia o ZIP para uma pasta local. Instale Node.js 22 ou 24 e Python 3.12 com o launcher do Windows.
2. Abra o Prompt de Comando na pasta extraída e execute `scripts\instalar.bat`. Essa etapa baixa as dependências.
3. Execute `scripts\gerar_dados.bat` para regenerar as três camadas.
4. Execute `scripts\iniciar.bat`. O Vite abre a aplicação no navegador. Use o endereço indicado no terminal caso a abertura automática esteja desativada. Mantenha essa janela aberta enquanto usar a versão local.
5. Execute `scripts\testar.bat` para testar os dados e `scripts\build.bat` para compilar e verificar o tamanho dos arquivos.

Use Edge ou Chrome recente. O site precisa ser servido por HTTP(S). O build contém o WASM, o worker e os Parquets. A instalação inicial requer internet.

Se a pasta `frontend/dist` estiver incluída no ZIP, você também pode demonstrar o build pronto com `scripts\abrir_build.bat` e acessar `http://127.0.0.1:4173`. Para esse atalho basta Python 3.12 com o launcher, sem instalar bibliotecas do projeto.

## Roteiro de demonstração

Na Visão geral, selecione um ponto do mapa ou escolha um município no filtro. Examine Educação, Demografia e Trabalho usando o mesmo ano. Explore os componentes de Oportunidades. No Comparador, informe um município de referência. Em Estudos locais, dê um título ao recorte, salve e exporte CSV ou abra a impressão para salvar em PDF. Consulte as definições no Catálogo.

Os estudos ficam no armazenamento local do navegador, por origem. Eles são acessíveis no mesmo navegador e endereço e podem ser removidos ao limpar os dados do site. O mapa mostra pontos aproximados e inclui apenas a amostra simulada.

## Hospedagem estática

No Cloudflare Pages, use raiz `frontend`, comando `npm run build` e saída `dist`. Inclua `frontend/public/data` no repositório. O Python é usado durante a preparação local dos dados. Para upload manual, use o conteúdo de `frontend/dist` após o build. O verificador local recusa qualquer arquivo com 25 MiB ou mais. A publicação deve ser feita separadamente com sua autorização.

O build comprime o motor WASM. O navegador o descomprime em memória e repassa os bytes ao worker. Isso mantém o arquivo estático dentro do limite de hospedagem sem CDN externa.

[Modelo dimensional e metodologia](docs/modelo.md)

O teste opcional de navegação usa Microsoft Edge e Playwright Core. Na pasta do projeto, execute `npm --prefix .browser-test install playwright-core` e, após compilar, `node tests/browser-smoke.mjs`.
