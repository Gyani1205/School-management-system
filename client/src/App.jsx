import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import MarkAttendance from './pages/MarkAttendance.jsx';
import AttendanceHistory from './pages/AttendanceHistory.jsx';
import FeeDashboard from './pages/FeeDashboard.jsx';
import StudentFee from './pages/StudentFee.jsx';
import Payments from './pages/Payments.jsx';
import FeeReports from './pages/FeeReports.jsx';
import AttendanceReports from './pages/AttendanceReports.jsx';
import Chat from './pages/Chat.jsx';

function RequireAuth() {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <p className="p-8 text-sm text-slate-500">Loading…</p>;
  // Keep the full URL (filters included) so a shared link still works after logging in.
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}

// Convenience only: the API enforces the same rules independently.
function RequireAdmin() {
  const { user } = useAuth();
  return user.role === 'SUPER_ADMIN' ? <Outlet /> : <Message title="You don’t have access to this page" text="It is only available to the Super Admin." />;
}

function Message({ title, text }) {
  return (
    <div className="card mx-auto mt-10 max-w-md p-8 text-center">
      <h1 className="text-xl font-bold text-navy">{title}</h1>
      <p className="mt-2 text-sm text-slate-600">{text}</p>
      <Link className="btn mt-5" to="/">Go to dashboard</Link>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<RequireAuth />}>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="attendance" element={<MarkAttendance />} />
          <Route path="attendance/history" element={<AttendanceHistory />} />
          <Route path="admin" element={<RequireAdmin />}>
            <Route path="attendance/reports" element={<AttendanceReports />} />
            <Route path="fees" element={<FeeDashboard />} />
            <Route path="fees/students/:id" element={<StudentFee />} />
            <Route path="fees/reports" element={<FeeReports />} />
            <Route path="payments" element={<Payments />} />
            <Route path="chat" element={<Chat />} />
          </Route>
          <Route path="*" element={<Message title="Page not found" text="Check the address, or start from the dashboard." />} />
        </Route>
      </Route>
    </Routes>
  );
}
