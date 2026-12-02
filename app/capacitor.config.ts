import type { CapacitorConfig } from '@capacitor/cli';
// Plataformas nativas: npx cap add android && npx cap add ios (iOS exige Mac ou build em nuvem).
const config: CapacitorConfig = {
  appId: 'br.com.novatanabi.premium',
  appName: 'Nova Tanabi Premium',
  webDir: 'dist',
};
export default config;
