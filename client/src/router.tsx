import { createBrowserRouter } from 'react-router';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { GuestRoute } from '@/components/routing/GuestRoute';
import { HomeRedirect } from '@/components/routing/HomeRedirect';
import { ProtectedRoute } from '@/components/routing/ProtectedRoute';
import { AdminUsersPage } from '@/features/admin-users/pages/AdminUsersPage';
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { ResetPasswordPage } from '@/features/auth/pages/ResetPasswordPage';
import { SignupPage } from '@/features/auth/pages/SignupPage';
import { VerifyEmailPage } from '@/features/auth/pages/VerifyEmailPage';
import { HomePage } from '@/pages/HomePage';
import { NotFoundPage } from '@/pages/NotFoundPage';

// The routes table from docs/specs/04-frontend.md. Guard components wrap their pages
// as layout routes: they render <Outlet /> (the page) or a <Navigate> redirect.
export const router = createBrowserRouter([
  { path: '/', element: <HomeRedirect /> },
  {
    element: <GuestRoute />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/signup', element: <SignupPage /> },
      { path: '/verify-email', element: <VerifyEmailPage /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
    ],
  },
  {
    element: <ProtectedRoute roles={['tutor']} />,
    children: [{ path: '/tutor', element: <HomePage /> }],
  },
  {
    element: <ProtectedRoute roles={['student']} />,
    children: [{ path: '/student', element: <HomePage /> }],
  },
  {
    element: <ProtectedRoute roles={['admin']} />,
    children: [
      {
        // The sidebar layout wraps every admin page.
        element: <AdminLayout />,
        children: [{ path: '/admin/users', element: <AdminUsersPage /> }],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]);
