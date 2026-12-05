import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // լոկալ աշխատելիս /api հարցումները ուղարկում է Express սերվերին
    proxy: { '/api': 'http://localhost:3000' },
  },
});
