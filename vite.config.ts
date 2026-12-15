import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      // Two pages: the main site and the quiz at /quiz/.
      input: { main: 'index.html', quiz: 'quiz/index.html' },
    },
  },
});
