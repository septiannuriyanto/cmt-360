import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// Admin Management is for super users only. The database enforces this too (RLS / assert_super_user),
// this just keeps everyone else from landing on pages that would fail.
const SuperUserRoute: React.FC = () => {
  const { isSuperUser } = useAuth();
  if (!isSuperUser) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
};

export default SuperUserRoute;
