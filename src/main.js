import './styles/index.css'
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { useDb, installPersistence } from './stores/db'
import { runClocks } from './services/lifecycle'

const app = createApp(App)
const pinia = createPinia()
app.use(pinia)
const db = useDb()
installPersistence(db)
runClocks() // system timers (90/730-day, investor clocks, deal/task expiry) - DMS_07 §10
app.use(router)
app.config.globalProperties.__ = window.__ = (s, a = []) => s.replace(/{(\d+)}/g, (m, i) => a[i] ?? m)
app.mount('#app')
