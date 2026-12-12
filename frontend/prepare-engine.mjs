import {readFile, mkdir, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {gzipSync} from 'node:zlib';
const require = createRequire(import.meta.url);
const source = require.resolve('@duckdb/duckdb-wasm/dist/duckdb-mvp.wasm');
await mkdir(new URL('./public/engine/',import.meta.url), {recursive:true});
// .bin keeps the host from treating this file as a precompressed HTTP representation.
await writeFile(new URL('./public/engine/duckdb-gzip.bin',import.meta.url), gzipSync(await readFile(source)));
