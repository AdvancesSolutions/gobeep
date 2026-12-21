import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import PortalHome from "./pages/PortalHome";
import MapPage from "./pages/MapPage";
import { readToken } from "./lib/adminApi";
import "./App.css";

// Lê o token a cada visita: depois de "Sair", a raiz volta a mostrar o login.
function Entry() {
  return readToken() ? <Navigate to="/map" replace /> : <PortalHome />;
}

// Os painéis de diretor, apresentador, anunciante, gabinete e emissora (src/pages/*) usam dados de exemplo e
// não têm conta própria no servidor. Só voltam às rotas quando tiverem login e dados reais.
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Entry />} />
        <Route path="/map" element={<MapPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
