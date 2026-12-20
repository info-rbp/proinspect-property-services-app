// Bundle the existing platform domain entry and reuse the React Router runtime context.
import {build} from 'esbuild';
import {readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const root = fileURLToPath(new URL('../..', import.meta.url));
const compiled = '../server/index.js';
await build({
  absWorkingDir:root,
  entryPoints: ['apps/platform/node/domain-entry.ts'], bundle:true, platform:'node', format:'esm',
  target:'node22', packages:'external', outfile:'apps/platform/build/google/domain.mjs',
  define:{'import.meta.env.MODE':'"production"'},
  plugins:[{name:'google-runtime-bindings', setup(builder) {
    builder.onResolve({filter:/^virtual:react-router\/server-build$/}, () => ({path:compiled,external:true}));
    builder.onResolve({filter:/\/database\/context$/}, () => ({path:'context',namespace:'node-context'}));
    builder.onLoad({filter:/.*/,namespace:'node-context'}, () => ({contents:'import {entry} from "platform:built-context"; export const {runtimeContext, platformEnv} = entry.module;'}));
    builder.onResolve({filter:/^platform:built-context$/}, () => ({path:compiled,external:true}));
  }}]
});
// Provider credentials and deployment-specific values never enter this binding.
const gatesPath = new URL('../../apps/platform/node/google/staging-flags.json', import.meta.url);
const gates = JSON.parse(await readFile(gatesPath, 'utf8'));
await writeFile(new URL('../../apps/platform/build/google/staging-flags.json', import.meta.url), JSON.stringify(gates));
