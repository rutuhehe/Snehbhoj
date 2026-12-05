import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Serves the Vercel /api/ors-optimize function during `vite dev` so the browser never calls ORS directly.
function orsProxyDevPlugin(env) {
  return {
    name: 'ors-proxy-dev',
    configureServer(server) {
      if (env.ORS_API_KEY && !process.env.ORS_API_KEY) {
        process.env.ORS_API_KEY = env.ORS_API_KEY;
      }
      server.middlewares.use('/api/ors-optimize', async (request, response) => {
        try {
          const { default: handler } = await server.ssrLoadModule('/api/ors-optimize.js');
          await handler(request, response);
        } catch (error) {
          response.statusCode = 500;
          response.setHeader('Content-Type', 'application/json');
          response.end(JSON.stringify({ error: error.message || 'Route proxy failed.' }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), orsProxyDevPlugin(env)],
    server: { port: 5173 },
  };
});
