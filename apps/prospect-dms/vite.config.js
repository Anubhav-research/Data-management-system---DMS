import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import frappeui from 'frappe-ui/vite'
import path from 'node:path'
import { loadEnv } from '../../services/lib/common.mjs'

// Prospect DMS. The proxy is the ONLY way out of this website: /api goes to its own back end, /bridge and /tp to
// the routes it is allowed. The service key is added here, on the server side; the browser never holds it.
const env = loadEnv()
const key = { 'x-api-key': env.P_API_KEY }
const target = (port) => `http://127.0.0.1:${port}`

export default defineConfig({
  plugins: [
    frappeui({ frappeProxy: false, jinjaBootData: false, buildConfig: false, lucideIcons: true }),
    vue(),
  ],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  server: {
    port: Number(env.PDMS_PORT), strictPort: true, host: env.HOST, open: false,
    proxy: {
      '/api': { target: target(env.P_API_PORT), headers: key },
      '/bridge': { target: target(env.BRIDGE_PORT), headers: key, rewrite: (p) => p.replace(/^\/bridge/, '') },
      '/tp': { target: target(env.TP_SIM_PORT), headers: key },
      // Content Hub (documents + circulars, shared by every DMS): the key tells it which website and team is asking
      '/content': { target: target(env.CONTENT_PORT), headers: key },
      // meeting service (meet-sim now, the real Zoom / Google Meet integration later): the key tells it which website asks
      '/meet': { target: target(env.MEET_SIM_PORT), headers: key },
    },
  },
  // DECISION-13 (default, confirm): what happens to an investor's personal data here after acceptance (remove | hide)
  define: {
    // the demo clock (PROMPT_MEETINGS_V3 §13.2): shown to Admin only when DEMO_MODE=true
    __DEMO_MODE__: JSON.stringify(String(env.DEMO_MODE || '').toLowerCase() === 'true'),
    __INVESTOR_DATA_IN_PDMS__: JSON.stringify(env.INVESTOR_DATA_IN_PDMS === 'hide' ? 'hide' : 'remove'),
    // the dashboard's Investor DMS links open the other website (services/investorFigures.js)
    __DMS_PORTS__: JSON.stringify({ p: String(env.PDMS_PORT), i: String(env.IDMS_PORT) }),
  },
  // the QA copy (npm run qa:all) keeps its own dependency cache, so it never reloads the demo someone has open
  ...(process.env.DMS_RUN_DIR ? { cacheDir: path.join(process.env.DMS_RUN_DIR, 'vite-prospect-dms') } : {}),
  preview: { port: 4175 },
})
