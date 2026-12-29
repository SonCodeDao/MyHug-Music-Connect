import { build } from 'esbuild';
import { mkdir, writeFile } from 'node:fs/promises';
await mkdir('extension/dist', { recursive:true });
const entries = ['background','content'];
for (const name of entries) await build({ entryPoints:[`extension/src/${name}.ts`], outfile:`extension/dist/${name}.js`, bundle:true, platform:'browser', format:'iife', target:'chrome120' });
const manifest = { manifest_version:3, name:'MyHug Music Connect', version:'1.0.0', description:'Điều khiển YouTube Music trên máy tính từ thiết bị trong mạng nội bộ.', permissions:['alarms'],host_permissions:['https://music.youtube.com/*','http://127.0.0.1:47831/*','http://localhost:47831/*'], background:{service_worker:'dist/background.js'}, content_scripts:[{matches:['https://music.youtube.com/*'],js:['dist/content.js'],run_at:'document_idle'}], action:{default_title:'MyHug Music Connect'} };
await writeFile('extension/manifest.json', JSON.stringify(manifest,null,2));

