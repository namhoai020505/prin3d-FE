import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import {
  clearAuthSession,
  getAccessToken,
  getPostLoginRedirect,
  getRefreshToken,
  getRoleFromAccessToken,
  isAccessTokenExpired,
  normalizeRole,
} from '../lib/auth';
import { refreshAccessToken } from '../lib/api';
import { verifyAdminSession } from '../services/authService';

type AuthCheckState = 'checking' | 'allowed' | 'login' | 'forbidden';

type RequireAuthProps = {
  allowedRoles?: string[];
  verifyAdmin?: boolean;
  children?: React.ReactNode;
};

const getErrorStatus = (error: unknown) =>
  typeof error === 'object' &&
  error !== null &&
  'response' in error &&
  typeof error.response === 'object' &&
  error.response !== null &&
  'status' in error.response &&
  typeof error.response.status === 'number'
    ? error.response.status
    : undefined;

const RequireAuth = ({
  allowedRoles = [],
  verifyAdmin = false,
  children,
}: RequireAuthProps) => {
  const location = useLocation();
  const [authState, setAuthState] = useState<AuthCheckState>('checking');

  useEffect(() => {
    let isMounted = true;

    const setSafeAuthState = (nextState: AuthCheckState) => {
      if (isMounted) {
        setAuthState(nextState);
      }
    };

    const authorizeToken = async (token: string) => {
      const normalizedRole = normalizeRole(getRoleFromAccessToken(token));
      const normalizedAllowedRoles = allowedRoles.map((role) => normalizeRole(role));
      const hasAllowedRole =
        normalizedAllowedRoles.length === 0 ||
        normalizedAllowedRoles.includes(normalizedRole);

      if (!hasAllowedRole) {
        setSafeAuthState('forbidden');
        return;
      }

      if (!verifyAdmin) {
        setSafeAuthState('allowed');
        return;
      }

      try {
        await verifyAdminSession();
        setSafeAuthState('allowed');
      } catch (error: unknown) {
        if (getErrorStatus(error) === 401) {
          clearAuthSession();
          setSafeAuthState('login');
          return;
        }

        setSafeAuthState('forbidden');
      }
    };

    const checkAuth = async () => {
      let token = getAccessToken();

      if (!token && getRefreshToken()) {
        token = await refreshAccessToken();
      }

      if (!token) {
        clearAuthSession();
        setSafeAuthState('login');
        return;
      }

      if (isAccessTokenExpired(token)) {
        const refreshedToken = await refreshAccessToken();

        if (!refreshedToken) {
          setSafeAuthState('login');
          return;
        }

        token = refreshedToken;
      }

      await authorizeToken(token);
    };

    void checkAuth();

    return () => {
      isMounted = false;
    };
  }, [allowedRoles, verifyAdmin]);

  useEffect(() => {
    if (authState === 'login' && typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('idea2model:open-login-modal', { detail: { mode: 'login' } }),
      );
    }
  }, [authState]);

  if (authState === 'checking') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F3EE] text-sm font-semibold text-[#7A706C]">
        Đang kiểm tra quyền truy cập...
      </div>
    );
  }

  if (authState === 'login') {
    return <Navigate to="/" replace />;
  }

  if (authState === 'forbidden') {
    const ownPortal = getPostLoginRedirect(getRoleFromAccessToken());
    const fallbackTarget =
      ownPortal !== '/' && location.pathname.startsWith(ownPortal) ? '/' : ownPortal;
    return <Navigate to={fallbackTarget} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
};

export default RequireAuth;
