import { build } from 'esbuild';

// Bundle the chapter data shared by Astro into a standalone edge Worker.
await build({
  entryPoints: ['src/worker/site.ts'], outfile: 'dist/server/index.js',
  bundle: true, format: 'esm', platform: 'browser', target: 'es2022',
});
