import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const ATTENDANCE = [['/attendance', 'Mark attendance'], ['/attendance/history', 'Attendance history']];
const ROLE_LABELS = { SUPER_ADMIN: 'Super Admin', TEACHER: 'Teacher' };
const NAV = {
  SUPER_ADMIN: [['/', 'Dashboard'], ...ATTENDANCE, ['/admin/attendance/reports', 'Attendance reports'], ['/admin/fees', 'Fees'],
    ['/admin/payments', 'Payment history'], ['/admin/fees/reports', 'Fee reports'], ['/admin/chat', 'Ask the register']],
  TEACHER: [['/', 'Dashboard'], ...ATTENDANCE],
};

export default function Layout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  return (
    <div className="min-h-screen lg:pl-60">
      <header className="flex items-center justify-between bg-navy px-4 py-3 text-white lg:hidden">
        <span className="font-bold">School Register</span>
        <button className="rounded border border-white/40 px-3 py-1 text-sm" aria-expanded={open} onClick={() => setOpen(!open)}>Menu</button>
      </header>
      <aside className={`${open ? 'block' : 'hidden'} bg-navy text-white lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-60 lg:flex-col`}>
        <p className="hidden px-5 py-5 text-lg font-bold lg:block">School Register</p>
        <nav className="flex-1 space-y-1 px-3 py-2">
          {(NAV[user.role] ?? []).map(([to, label]) => (
            <NavLink key={to} to={to} end onClick={() => setOpen(false)}
              className={({ isActive }) => `block rounded-md px-3 py-2 text-sm ${isActive || (to === '/admin/fees' && pathname.startsWith('/admin/fees/students')) ? 'bg-white font-semibold text-navy' : 'text-blue-100 hover:bg-white/10'}`}>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-white/15 p-4 text-sm">
          <p className="font-semibold">{user.name}</p>
          <p className="text-blue-200">{ROLE_LABELS[user.role] ?? user.role}</p>
          <button className="mt-2 underline underline-offset-2" onClick={logout}>Log out</button>
        </div>
      </aside>
      <main className="mx-auto max-w-6xl p-4 sm:p-8"><Outlet /></main>
    </div>
  );
}
