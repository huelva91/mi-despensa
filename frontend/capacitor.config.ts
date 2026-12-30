import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.midespensa.app",
  appName: "Mi Despensa",
  webDir: "dist",
  android: {
    // Permite conectar por HTTP a la IP local de tu Raspberry Pi durante las pruebas
    // (en producción usa HTTPS con Cloudflare Tunnel)
    allowMixedContent: true,
  },
  server: {
    androidScheme: "http",
    cleartext: true,
  },
};

export default config;
