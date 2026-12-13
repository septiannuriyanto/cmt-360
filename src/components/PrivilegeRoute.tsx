import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// Keeps users without the given privilege (public.privileges code) off a route; super users hold every privilege
const PrivilegeRoute: React.FC<{ privilege: string; redirectTo?: string }> = ({ privilege, redirectTo = '/dashboard' }) => {
  const { can } = useAuth();
  if (!can(privilege)) return <Navigate to={redirectTo} replace />;
  return <Outlet />;
};

export default PrivilegeRoute;
