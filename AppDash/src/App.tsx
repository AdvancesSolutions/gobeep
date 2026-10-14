import React from "react";
import { BrowserRouter, Routes, Route, useNavigate, Navigate } from "react-router-dom";
import PortalHome from "./pages/PortalHome";
import MapPage from "./pages/MapPage";
import DirectorDashboard from "./pages/director/DirectorDashboard";
import PresenterDashboard from "./pages/presenter/PresenterDashboard";
import AdvertiserDashboard from "./pages/advertiser/AdvertiserDashboard";
import PoliticianDashboard from "./pages/politician/PoliticianDashboard";
import BroadcasterDashboard from "./pages/broadcaster/BroadcasterDashboard";
import "./App.css";

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles: string[];
}

function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const userType = sessionStorage.getItem("@beepdash_user_type");
  if (!userType || !allowedRoles.includes(userType)) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

function AppRoutes() {
  const navigate = useNavigate();

  const handleBack = () => {
    sessionStorage.removeItem("@beepdash_user_type");
    navigate("/");
  };

  return (
    <Routes>
      <Route path="/" element={<PortalHome />} />
      <Route path="/map" element={<MapPage />} />
      
      <Route path="/director" element={
        <ProtectedRoute allowedRoles={["diretor"]}>
          <DirectorDashboard onBack={handleBack} />
        </ProtectedRoute>
      } />
      
      <Route path="/presenter" element={
        <ProtectedRoute allowedRoles={["apresentador"]}>
          <PresenterDashboard onBack={handleBack} />
        </ProtectedRoute>
      } />
      
      <Route path="/advertiser" element={
        <ProtectedRoute allowedRoles={["agencia", "anunciante"]}>
          <AdvertiserDashboard onBack={handleBack} />
        </ProtectedRoute>
      } />
      
      <Route path="/politician" element={
        <ProtectedRoute allowedRoles={["gabinete"]}>
          <PoliticianDashboard onBack={handleBack} />
        </ProtectedRoute>
      } />
      
      <Route path="/broadcaster" element={
        <ProtectedRoute allowedRoles={["emissora"]}>
          <BroadcasterDashboard onBack={handleBack} />
        </ProtectedRoute>
      } />
    </Routes>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;
