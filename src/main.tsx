import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import { watchErrors } from './lib/errors';

watchErrors();

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// عامل الخدمة: يعمل التطبيق بلا إنترنت مؤقتاً، وتصل الإشعارات والتطبيق مغلق
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  addEventListener('load', () => { navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).catch(() => undefined); });
}
