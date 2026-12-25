import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { CustomerHome } from "./pages/CustomerHome";
import { OwnerDashboard } from "./pages/OwnerDashboard";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<CustomerHome />} />
        <Route path="/owner" element={<OwnerDashboard />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
