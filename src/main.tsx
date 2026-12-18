import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
// Font dibundel ke APK (huruf Latin saja) supaya tampil sama walau HP sedang offline
import '@fontsource/plus-jakarta-sans/latin-400.css';
import '@fontsource/plus-jakarta-sans/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-700.css';
import '@fontsource/plus-jakarta-sans/latin-800.css';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
