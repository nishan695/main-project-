import React, { useEffect, useRef } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAppStore } from '../store/AppStoreContext';
import type { UserRole } from '../types/domain';

export const RoleRoute: React.FC<{
  allowedRole: UserRole;
  children: React.ReactNode;
}> = ({ allowedRole, children }) => {
  const { currentUser, notify } = useAppStore();
  const location = useLocation();
  const warnedRef = useRef<string | null>(null);

  const isDisallowed = Boolean(currentUser && currentUser.role !== allowedRole);

  useEffect(() => {
    if (isDisallowed && warnedRef.current !== location.pathname) {
      warnedRef.current = location.pathname;
      notify('Access denied: redirected to your role dashboard.', 'error');
    }
  }, [isDisallowed, location.pathname, notify]);

  if (!currentUser) {
    return <Navigate to="/signin" replace state={{ from: location.pathname }} />;
  }

  if (currentUser.role !== allowedRole) {
    return <Navigate to={`/${currentUser.role}`} replace />;
  }

  return <>{children}</>;
};
