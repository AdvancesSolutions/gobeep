import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import './premium.css'

window.onerror = function(msg, url, lineNo, columnNo, error) {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;top:0;left:0;right:0;background:red;color:white;z-index:999999;padding:20px;font-size:20px;word-break:break-all;';
  el.innerHTML = '<h2>CRASH GLOBAL!</h2><p>' + msg + '</p><p>' + url + ':' + lineNo + ':' + columnNo + '</p><pre>' + (error && error.stack ? error.stack : '') + '</pre>';
  document.body.appendChild(el);
  return false;
};

window.addEventListener('unhandledrejection', function(event) {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;top:0;left:0;right:0;background:red;color:white;z-index:999999;padding:20px;font-size:20px;word-break:break-all;';
  el.innerHTML = '<h2>PROMISE REJECTION!</h2><p>' + event.reason + '</p>';
  document.body.appendChild(el);
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
