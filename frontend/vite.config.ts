
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // Use (process as any) to bypass TypeScript type checking for 'cwd' and 'env'
  // which might be restricted in certain development environments.
  const nodeProcess = process as any;

  // Load environment variables from .env files.
  // The empty string as the third argument ensures all environment variables are loaded, 
  // not just those with a specific prefix like VITE_.
  const env = loadEnv(mode, nodeProcess.cwd(), '');
  
  return {
    plugins: [react()],
    define: {
      // Define process.env.API_KEY to be available in the client-side code.
      // This is crucial for initializing the GoogleGenAI client in the browser.
      'process.env.API_KEY': JSON.stringify(env.API_KEY || nodeProcess.env.API_KEY),
    },
  };
});
