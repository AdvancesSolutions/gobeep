import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import './premium.css'
import { registerTVRemoteKeys } from './lib/tvRemote'

// Registra as teclas coloridas do controle Samsung (Tizen) — sem isso o app
// nunca recebe Red/Green/Yellow/Blue. Nas demais plataformas é um no-op seguro.
registerTVRemoteKeys()

// Log de erros discreto: o overlay vermelho cobria a tela inteira em qualquer
// erro não fatal (imagem quebrada, warning de socket) e dava a sensação de
// travamento. Agora só loga; erros fatais são capturados pelo ErrorBoundary
// do player (TVApp.tsx) que já oferece botão de reload.
window.onerror = function (msg, url, lineNo, columnNo) {
  console.error('[BeepApp] Erro global:', msg, url, lineNo, columnNo)
}

window.addEventListener('unhandledrejection', function (event) {
  console.error('[BeepApp] Promise rejeitada:', event.reason)
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
