import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function classicFileProtoHtmlPlugin(): Plugin {
  return {
    name: 'classic-file-proto-html',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml(html) {
      let result = html;
      // Strip type="module" and crossorigin so file:// opens as classic script without CORS issues.
      result = result.replace(/\s+type=(["'])module\1/gi, '');
      result = result.replace(/\s+nomodule(?=\s|>)/gi, '');
      result = result.replace(/\s+crossorigin(?:=(["'])[^"']*\1)?/gi, '');
      // Move external app bundle <script src="..."> to bottom of <body> so #root & fallback handlers run first.
      const externalScripts: string[] = [];
      result = result.replace(/<script\b([^>]*\bsrc=[^>]*)><\/script>\s*/gi, (_match, attrs: string) => {
        const cleaned = attrs.replace(/\s+\bdefer\b/gi, '');
        externalScripts.push(`<script${cleaned}></script>`);
        return '';
      });
      if (externalScripts.length > 0) {
        result = result.replace(/<\/body>/i, `  ${externalScripts.join('\n  ')}\n  </body>`);
      }
      return result;
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), classicFileProtoHtmlPlugin()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    cssCodeSplit: false,
    assetsInlineLimit: 0,
    rollupOptions: {
      input: path.resolve(__dirname, 'index.html'),
      output: {
        format: 'iife',
        name: 'MyriadRuinApp',
        inlineDynamicImports: true,
        entryFileNames: 'js/app.js',
        chunkFileNames: 'js/[name]-[hash].js',
        assetFileNames(assetInfo) {
          const fileName = assetInfo.names?.[0] ?? assetInfo.name ?? '';
          const ext = path.extname(fileName).toLowerCase();
          if (ext === '.css') {
            return 'css/app.css';
          }
          if (['.woff2', '.woff', '.ttf', '.otf', '.eot'].includes(ext)) {
            return 'fonts/[name]-[hash][extname]';
          }
          if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.avif', '.ico'].includes(ext)) {
            return 'img/[name]-[hash][extname]';
          }
          return 'assets/[name]-[hash][extname]';
        },
      },
    },
  },
});
