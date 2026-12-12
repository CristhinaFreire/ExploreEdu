import assert from 'node:assert/strict';
import {chromium} from '../.browser-test/node_modules/playwright-core/index.mjs';
import {preview} from '../frontend/node_modules/vite/dist/node/index.js';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../frontend/',import.meta.url));
const server = await preview({root,preview:{host:'127.0.0.1',port:4182,strictPort:true}});
let browser;
try {
  browser = await chromium.launch({channel:'msedge', headless:true});
  const page = await browser.newPage({acceptDownloads:true});
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('http://127.0.0.1:4182');
  await page.getByText('Evolução das matrículas').waitFor({timeout:30000});
  assert.equal(await page.locator('tbody tr').count(),12);
  await page.getByRole('button',{name:'Caxias do Sul',exact:true}).click();
  await page.waitForFunction(()=>document.querySelectorAll('tbody tr').length===1);
  await page.getByLabel(/^Ano/).selectOption('2024');
  await page.getByLabel('Área de formação').selectOption('1');
  for (const name of ['Educação','Demografia','Trabalho','Oportunidades','Comparador','Estudos locais','Catálogo']) {
    await page.getByRole('button',{name,exact:true}).click();
    await page.getByRole('heading',{name,exact:true,level:1}).waitFor();
    assert.equal(await page.getByRole('alert').count(),0);
    if (name==='Oportunidades') await page.getByText('Como o score é calculado').waitFor();
    if (name==='Comparador') {
      await page.getByLabel('Município de referência').selectOption('4314902');
      await page.waitForFunction(()=>document.querySelectorAll('tbody tr').length===2);
    }
    if (name==='Estudos locais') {
      await page.getByLabel('Título').fill('Estudo de teste');
      await page.getByRole('button',{name:'Salvar recorte atual'}).click();
      const downloaded=page.waitForEvent('download');
      await page.getByRole('button',{name:'Exportar CSV'}).click();
      assert.equal((await downloaded).suggestedFilename(),'exploreedu-estudo.csv');
      await page.evaluate(()=>{window.print=()=>{document.body.dataset.printed='yes';};});
      await page.getByRole('button',{name:'Imprimir / PDF'}).click();
      assert.equal(await page.locator('body').getAttribute('data-printed'),'yes');
      await page.reload();
      await page.getByRole('button',{name:'Estudos locais'}).click();
      await page.getByLabel('Estudos salvos').selectOption({label:'Estudo de teste'});
      await page.getByRole('heading',{name:'Estudo de teste'}).waitFor();
    }
    if (name==='Catálogo') await page.getByRole('heading',{name:'fat_demografia'}).waitFor();
  }
  assert.deepEqual(errors,[]);
  console.log('Edge: oito módulos, filtros, mapa, comparador, persistência, CSV e acionamento da impressão.');
} finally {
  await browser?.close();
  await new Promise((resolve,reject)=>server.httpServer.close(error=>error?reject(error):resolve()));
}
