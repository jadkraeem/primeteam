import type { CapacitorConfig } from '@capacitor/cli';

// تطبيق أندرويد «برايم تيم»: غلاف أصلي يفتح الموقع المنشور نفسه (فيتحدّث تلقائياً مع كل نشر)
// والإشعارات تصل عبر خدمة Google (FCM) فوراً حتى والتطبيق مغلق.
const config: CapacitorConfig = {
  appId: 'com.primeview.primeteam',
  appName: 'برايم تيم',
  webDir: 'dist',
  server: {
    url: 'https://jadkraeem.github.io/primeteam/',
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#0c1719',
  },
};

export default config;
