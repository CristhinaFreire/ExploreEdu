import * as duck from '@duckdb/duckdb-wasm';
import worker from '@duckdb/duckdb-wasm/dist/duckdb-browser-mvp.worker.js?url';

async function connect() {
  const db = new duck.AsyncDuckDB(new duck.VoidLogger(), new Worker(worker));
  const engine = await fetch('/engine/duckdb-gzip.bin');
  if (!engine.ok || !engine.body) throw Error('Motor analítico indisponível.');
  const wasm = await new Response(engine.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const wasmUrl = URL.createObjectURL(new Blob([wasm], {type:'application/wasm'}));
  try { await db.instantiate(wasmUrl); }
  finally { URL.revokeObjectURL(wasmUrl); }
  const connection = await db.connect();
  const manifest = await fetch('/data/catalog.json');
  if (!manifest.ok) throw Error('Execute gerar_dados.bat para preparar os dados.');
  return {db, connection, catalog: await manifest.json() as Catalog[]};
}
export type Catalog = {name:string;rows:number;columns:string[]};
let opening: ReturnType<typeof initialize> | undefined;
// DuckDB-Wasm exposes one asynchronous connection to the UI.  Preparing two
// statements at the same time can corrupt the worker state ("_setThrew is not
// defined"). Keep every UI query in one small queue instead.
let queryQueue: Promise<void> = Promise.resolve();
export function database() {
  return opening ??= initialize();
}
async function initialize() {
  const {db, connection, catalog} = await connect();
  for (const {name} of catalog) {
    if (!/^\w+$/.test(name)) throw Error('Nome inválido no catálogo.');
    const file = name + '.parquet';
    const response = await fetch('/data/'+file);
    if (!response.ok) throw Error('Arquivo ausente: '+file);
    await db.registerFileBuffer(file, new Uint8Array(await response.arrayBuffer()));
    await connection.query(`CREATE TABLE ${name} AS SELECT * FROM read_parquet('${file}')`);
  }
  const censoFile = 'censo_es_cursos_ies_2023_rs.parquet';
  const censoResponse = await fetch('/data/'+censoFile);
  if (!censoResponse.ok) throw Error('Recorte do Censo da Educação Superior indisponível.');
  await db.registerFileBuffer(censoFile, new Uint8Array(await censoResponse.arrayBuffer()));
  await connection.query(`CREATE TABLE censo_es_cursos_ies_2023_rs AS SELECT * FROM read_parquet('${censoFile}')`);
  return {connection,catalog};
}
export async function query<T>(sql:string, ...args:(number|string)[]):Promise<T[]> {
  const run = queryQueue.then(async()=>{
    const {connection} = await database();
    const stmt = await connection.prepare(sql);
    try {
      return (await stmt.query(...args)).toArray().map(row=>
        Object.fromEntries(Object.entries(row.toJSON()).map(([k,v])=>{
          // DuckDB/Arrow can expose aggregates as bigint, decimal-like values or numeric strings.
          // Normalize them once at the data boundary so tables, scores and charts use the same value.
          if (typeof v==='bigint') return [k,Number(v)];
          if (typeof v==='string' && v.trim()!=='' && Number.isFinite(Number(v))) return [k,Number(v)];
          const primitive = v!=null && typeof v==='object' ? Number(v) : NaN;
          return [k,Number.isFinite(primitive)?primitive:v];
        })) as T);
    } finally { await stmt.close(); }
  });
  queryQueue = run.then(()=>undefined,()=>undefined);
  return run;
}
