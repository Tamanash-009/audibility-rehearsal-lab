import {mkdir,cp} from 'node:fs/promises';
await mkdir('dist',{recursive:true});
for(const name of ['index.html','styles.css','app.mjs','model.mjs','manifest.webmanifest','sw.js','assets']) await cp(name,'dist/'+name,{recursive:true});
