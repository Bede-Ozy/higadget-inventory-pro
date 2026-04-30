import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import ProtectedRoute from './components/ProtectedRoute';

// Admin Pages (Placeholders for now)
import AdminLayout from './components/AdminLayout';
import AdminDashboard from './pages/admin/Dashboard';
import CreateUser from './pages/admin/CreateUser';
import Inventory from './pages/admin/Inventory';
import Products from './pages/admin/Products';
import Movements from './pages/admin/Movements';
import Migrate from './pages/admin/Migrate';

// Sales Pages (Placeholders for now)
import SalesLayout from './components/SalesLayout';
import SalesDashboard from './pages/sales/Dashboard';

function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<Login />} />

      {/* Admin Routes */}
      <Route path="/admin" element={
        <ProtectedRoute requireRole="admin">
          <AdminLayout />
        </ProtectedRoute>
      }>
        <Route index element={<AdminDashboard />} />
        <Route path="create-user" element={<CreateUser />} />
        <Route path="inventory" element={<Inventory />} />
        <Route path="products" element={<Products />} />
        <Route path="movements" element={<Movements />} />
        <Route path="migrate" element={<Migrate />} />
        {/* other admin routes like products, stock movements */}
      </Route>

      {/* Sales Routes */}
      <Route path="/sales" element={
        <ProtectedRoute requireRole="sales">
          <SalesLayout />
        </ProtectedRoute>
      }>
        <Route index element={<SalesDashboard />} />
      </Route>
    </Routes>
  );
}

export default App;
