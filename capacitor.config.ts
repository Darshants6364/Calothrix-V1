import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.calothrix.app',
  appName: 'Calothrix',
  webDir: 'dist',
  backgroundColor: '#FFFFFF',
  plugins: {
    SystemBars: {
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
      style: 'LIGHT',
    },
  },
  android: {
    useLegacyBridge: true,
  },
};

export default config;
