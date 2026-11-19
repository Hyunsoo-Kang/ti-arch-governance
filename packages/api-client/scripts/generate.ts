import { writeFile, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import openapiTS, { astToString } from 'openapi-typescript'

const specPath = fileURLToPath(new URL('../../../apps/api/src/openapi.json', import.meta.url))
const outPath = fileURLToPath(new URL('../src/schema.d.ts', import.meta.url))

const spec: unknown = JSON.parse(await readFile(specPath, 'utf8'))
const ast = await openapiTS(spec as Parameters<typeof openapiTS>[0])
await writeFile(outPath, astToString(ast))
