import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'app.morsel.tracker',
  appName: 'Morsel',
  webDir: 'dist',
  android: { adjustMarginsForEdgeToEdge: 'force', backgroundColor: '#F8F9F4' },
}

export default config
