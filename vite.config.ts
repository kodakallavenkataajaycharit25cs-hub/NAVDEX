import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(async ({ command, mode }) => {
  const plugins = [react()];
  if (command === 'serve' && mode !== 'test') {
    const { default: netlify } = await import('@netlify/vite-plugin');
    plugins.push(netlify({ edgeFunctions: { enabled: false } }));
  }
  return { plugins, server: { host: true, port: 5173 } };
});
