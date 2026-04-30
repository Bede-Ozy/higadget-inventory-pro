import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const ProtectedRoute = ({ children, requireRole }) => {
  const { currentUser, role } = useAuth();

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  // If role is required and it doesn't match, or if the user has no role
  if (requireRole && role !== requireRole) {
    // If they have no valid role, maybe send them to a holding page or login
    if (role === 'admin') return <Navigate to="/admin" replace />;
    if (role === 'sales') return <Navigate to="/sales" replace />;
    // Fallback if they are logged in but have no role set yet
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center p-8 bg-white rounded-xl shadow-sm">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Access Denied</h2>
          <p className="text-gray-600">Your account does not have an assigned role.</p>
          <p className="text-sm text-gray-400 mt-4">Please contact an administrator.</p>
        </div>
      </div>
    );
  }

  return children;
};

export default ProtectedRoute;
