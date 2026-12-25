import { lazy, Suspense } from 'react';
import {
  createBrowserRouter,
  Navigate,
  Outlet,
  RouterProvider,
} from 'react-router-dom';
import ConfirmDialogHost from './components/ConfirmDialogHost';
import LoginModal from './components/LoginModal';
import AiConsentModal from './components/AiConsentModal';
import RequireAuth from './components/RequireAuth';
import { useIdleTimeout } from './hooks/useIdleTimeout';
import { useSessionHeartbeat } from './lib/sessionHeartbeat';

// Layouts — loaded eagerly
import AdminLayout from './layouts/admin/AdminLayout';
import UserLayout from './layouts/user/UserLayout';

// Auth pages
import Login from './pages/auth/Login';

// User pages
const Home = lazy(() => import('./pages/user/Home'));
const Create3DStudio = lazy(() => import('./pages/user/Create3DStudio'));
const TicketPrices = lazy(() => import('./pages/user/TicketPrices'));
const MyBookings = lazy(() => import('./pages/user/MyBookings'));
const Profile = lazy(() => import('./pages/user/Profile'));
const OrderCheckoutReturn = lazy(() => import('./pages/user/OrderCheckoutReturn'));

// Admin pages
const DashboardPage = lazy(() => import('./pages/admin/dashboard/DashboardPage'));
const OrdersPage = lazy(() => import('./pages/admin/orders/OrdersPage'));
const ReviewsPage = lazy(() => import('./pages/admin/reviews/ReviewsPage'));
const AdminFulfillmentPage = lazy(() => import('./pages/admin/fulfillment/AdminFulfillmentPage'));
const FinancePage = lazy(() => import('./pages/admin/finance/FinancePage'));
const WarrantyPage = lazy(() => import('./pages/admin/warranty/WarrantyPage'));
const SystemAdminPage = lazy(() => import('./pages/admin/system/SystemAdminPage'));

// Staff pages
const StaffLayout = lazy(() => import('./components/staff/StaffLayout'));
const StaffReviewsPage = lazy(() => import('./pages/staff/StaffReviewsPage'));
const StaffFulfillmentKanbanPage = lazy(() => import('./pages/staff/StaffFulfillmentKanbanPage'));
const StaffOrdersPage = lazy(() => import('./pages/staff/StaffOrdersPage'));
const StaffDefectsPage = lazy(() => import('./pages/staff/StaffDefectsPage'));

// Fallback spinner while lazy chunks are loading - Light Wabi-Sabi & Vermilion Red
const PageLoader = () => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', backgroundColor: '#F6F3EE' }}>
    <div style={{ width: 40, height: 40, border: '3px solid rgba(35,31,30,0.1)', borderTopColor: '#B83B2A', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
    <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
  </div>
);

const customerRoles = ['customer', 'cus', 'staff', 'manager', 'admin'];
const adminRoles = ['admin'];
const managerRoles = ['manager'];
const staffRoles = ['staff'];

const RootLayout = () => {
  useIdleTimeout(10);
  useSessionHeartbeat();
  return (
    <>
      <Suspense fallback={<PageLoader />}>
        <Outlet />
      </Suspense>
      <ConfirmDialogHost />
      <LoginModal />
      <AiConsentModal />
    </>
  );
};

const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      { path: '/login', element: <Login /> },
      {
        element: <UserLayout />,
        children: [
          { path: '/', element: <Home /> },
          { path: '/create', element: <Create3DStudio /> },
          { path: '/ticket-prices', element: <TicketPrices /> },
          { path: '/pricing', element: <Navigate to="/ticket-prices" replace /> },
          {
            element: <RequireAuth key="require-customer" allowedRoles={customerRoles} />,
            children: [
              { path: '/my-bookings', element: <MyBookings /> },
              { path: '/orders', element: <MyBookings /> },
              { path: '/orders/:id/checkout-return', element: <OrderCheckoutReturn /> },
              { path: '/orders/:id/checkout-cancel', element: <OrderCheckoutReturn /> },
              { path: '/checkout/success', element: <OrderCheckoutReturn /> },
              { path: '/checkout/cancel', element: <OrderCheckoutReturn /> },
              { path: '/profile', element: <Profile /> },
            ],
          },
        ],
      },
      {
        element: <RequireAuth key="require-admin" allowedRoles={adminRoles} verifyAdmin />,
        children: [
          {
            path: '/admin',
            element: <AdminLayout />,
            children: [
              { index: true, element: <Navigate to="orders" replace /> },
              { path: 'dashboard', element: <DashboardPage /> },
              { path: 'orders', element: <OrdersPage /> },
              { path: 'orders/:id', element: <OrdersPage /> },
              { path: 'reviews', element: <ReviewsPage /> },
              { path: 'reviews/:generationId', element: <ReviewsPage /> },
              { path: 'fulfillment', element: <AdminFulfillmentPage /> },
              { path: 'fulfillment/:orderId', element: <AdminFulfillmentPage /> },
              { path: 'finance', element: <FinancePage /> },
              { path: 'warranty', element: <WarrantyPage /> },
              {
                path: 'system',
                element: (
                  <RequireAuth key="require-admin-system" allowedRoles={['admin']} verifyAdmin>
                    <SystemAdminPage />
                  </RequireAuth>
                ),
              },
              { path: '*', element: <Navigate to="orders" replace /> },
            ],
          },
        ],
      },
      {
        element: <RequireAuth key="require-manager" allowedRoles={managerRoles} verifyAdmin />,
        children: [
          {
            path: '/manager',
            element: <AdminLayout portalMode="manager" />,
            children: [
              { index: true, element: <Navigate to="dashboard" replace /> },
              { path: 'dashboard', element: <DashboardPage /> },
              { path: 'orders', element: <OrdersPage /> },
              { path: 'orders/:id', element: <OrdersPage /> },
              { path: 'reviews', element: <ReviewsPage /> },
              { path: 'reviews/:generationId', element: <ReviewsPage /> },
              { path: 'fulfillment', element: <AdminFulfillmentPage /> },
              { path: 'fulfillment/:orderId', element: <AdminFulfillmentPage /> },
              { path: 'finance', element: <FinancePage /> },
              { path: 'warranty', element: <WarrantyPage /> },
              { path: '*', element: <Navigate to="dashboard" replace /> },
            ],
          },
        ],
      },
      {
        element: <RequireAuth key="require-staff" allowedRoles={staffRoles} verifyAdmin />,
        children: [
          {
            path: '/staff',
            element: <StaffLayout />,
            children: [
              { index: true, element: <Navigate to="reviews" replace /> },
              { path: 'reviews', element: <StaffReviewsPage /> },
              { path: 'fulfillment', element: <StaffFulfillmentKanbanPage /> },
              { path: 'fulfillment/:orderId', element: <StaffFulfillmentKanbanPage /> },
              { path: 'orders', element: <StaffOrdersPage /> },
              { path: 'defects', element: <StaffDefectsPage /> },
              { path: '*', element: <Navigate to="reviews" replace /> },
            ],
          },
        ],
      },
      // Redirect legacy paths
      { path: '/movies/*', element: <Navigate to="/" replace /> },
      { path: '/cinemas/*', element: <Navigate to="/" replace /> },
      { path: '/cinema-schedule', element: <Navigate to="/" replace /> },
      { path: '/booking/*', element: <Navigate to="/" replace /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);

function App() {
  return <RouterProvider router={router} />;
}

export default App;
