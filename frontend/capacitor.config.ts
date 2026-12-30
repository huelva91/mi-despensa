import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.lixta.app",
  appName: "Lixta",
  webDir: "dist",
  android: {
    allowMixedContent: true,
    backgroundColor: "#020617",
    adjustMarginsForEdgeToEdge: "force",
  },
  server: {
    androidScheme: "http",
    cleartext: true,
  },
  plugins: {
    CapacitorHttp: {
      enabled: true,
    },
  },
};

export default config;
