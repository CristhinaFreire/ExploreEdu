import {readdir, stat} from 'node:fs/promises';
import {join} from 'node:path';
async function files(dir) {
  const entries = await readdir(dir,{withFileTypes:true});
  return (await Promise.all(entries.map(e=>e.isDirectory()?files(join(dir,e.name)):[join(dir,e.name)]))).flat();
}
const entries = await files('dist');
for (const file of entries) {
  if ((await stat(file)).size >= 25*1024*1024) throw Error(`Arquivo acima do orçamento: ${file}`);
}
for (const suffix of ['duckdb-gzip.bin','.parquet']) {
  if (!entries.some(file=>file.endsWith(suffix))) throw Error(`Build sem ${suffix}`);
}
console.log(`${entries.length} arquivos abaixo de 25 MiB`);
