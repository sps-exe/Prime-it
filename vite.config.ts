import { createHash } from 'node:crypto';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import electron from 'vite-plugin-electron';

/** Puts the script and styles inside index.html, so a browser never mixes an old page with new files. */
function onePage(): Plugin {
  return {
    name: 'one-page',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const page = bundle['index.html'];
      if (page?.type !== 'asset') return;
      let script = '';
      let style = '';
      for (const [name, file] of Object.entries(bundle)) {
        if (file === page) continue;
        if (file.type === 'chunk') script += file.code;
        else if (name.endsWith('.css')) style += file.source;
        else continue;
        delete bundle[name];
      }
      script = script.replaceAll('</script', '<\\/script');
      const hash = createHash('sha256').update(script).digest('base64');
      const policy = `default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; font-src data:; img-src 'self' data:; connect-src https://generativelanguage.googleapis.com; base-uri 'none'; form-action 'none'`;
      page.source = String(page.source)
        .replace(/<script type="module".*?<\/script>|<link rel="stylesheet".*?>/g, '')
        .replace('<meta charset="UTF-8" />', (tag) => `${tag}\n  <meta http-equiv="Content-Security-Policy" content="${policy}" />`)
        .replace('</head>', () => `<style>${style}</style>\n</head>`)
        .replace('</body>', () => `<script type="module">${script}</script>\n</body>`);
    },
  };
}

export default defineConfig(({ mode }) => ({
  root: 'src/renderer',
  base: './',
  plugins: [
    react(),
    onePage(),
    // `--mode web` leaves the desktop parts out.
    mode !== 'web' && electron([
      { entry: 'src/main/index.ts', vite: { root: '.', build: { outDir: 'dist-electron', rollupOptions: { output: { entryFileNames: 'main.js' } } } } },
      {
        entry: 'src/preload/index.ts',
        onstart: ({ reload }) => reload(),
        // A sandboxed preload script has to be CommonJS.
        vite: { root: '.', build: { outDir: 'dist-electron', emptyOutDir: false, lib: { entry: 'src/preload/index.ts', formats: ['cjs'], fileName: () => 'preload.cjs' } } },
      },
    ]),
  ],
  build: { outDir: '../../dist', emptyOutDir: true, assetsInlineLimit: 100_000, modulePreload: false },
}));
