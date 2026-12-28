
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './tailwind.css';
import './retro95.css';
import './phase2.css';
import './editorial.css';
import './soundBox.css';
import './answerFeedback.css';
import './shareConvert.css';
import './videoclub.css';
import './seoPractice.css';
import './dictionaryPopup.css';
import './mascot.css';
import './landing.css';

const analyticsToken = import.meta.env.VITE_CF_ANALYTICS_TOKEN;
if (analyticsToken) {
  const beacon = document.createElement('script');
  beacon.defer = true;
  beacon.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  beacon.setAttribute('data-cf-beacon', JSON.stringify({ token: analyticsToken }));
  document.head.appendChild(beacon);
}

document.documentElement.lang = document.documentElement.lang || 'en';
document.documentElement.setAttribute('translate', 'no');
document.documentElement.classList.add('notranslate');

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}
rootElement.setAttribute('translate', 'no');
rootElement.classList.add('notranslate');

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
