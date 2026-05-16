import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard, BookOpen, ClipboardList, Users,
  LogOut, Menu, X, GraduationCap, PlusCircle,
  ChevronRight, Bell, Settings, BarChart2, Monitor
} from 'lucide-react';

function NavItem({ to, icon: Icon, label, end = false, badge }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium
         transition-all duration-150 relative
         ${isActive
           ? 'bg-blue-600 text-white shadow-sm shadow-blue-200'
           : 'text-gray-500 hover:bg-gray-100 hover:text-gray-800'
         }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon size={17} className={isActive ? 'text-white' : 'text-gray-400 group-hover:text-gray-600'} />
          <span>{label}</span>
          {badge && (
            <span className="ml-auto bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
              {badge}
            </span>
          )}
        </>
      )}
    </NavLink>
  );
}

function SectionLabel({ children }) {
  return (
    <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest px-3 mb-1 mt-4">
      {children}
    </p>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => { logout(); navigate('/login'); };

  const roleLabel = { admin: 'Administrator', teacher: 'Teacher', student: 'Student' };
  const roleColor = {
    admin:   'bg-purple-100 text-purple-700',
    teacher: 'bg-blue-100 text-blue-700',
    student: 'bg-emerald-100 text-emerald-700',
  };

  const studentNav = [
    { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard', end: true },
    { to: '/exams',     icon: BookOpen,         label: 'Exams' },
    { to: '/results',   icon: ClipboardList,    label: 'My Results' },
  ];
  const teacherNav = [
    { to: '/dashboard',      icon: LayoutDashboard, label: 'Dashboard', end: true },
    { to: '/teacher/exams',  icon: BookOpen,         label: 'My Exams' },
    { to: '/exams',          icon: GraduationCap,    label: 'All Exams' },
  ];
  const adminNav = [
    { to: '/dashboard',     icon: LayoutDashboard, label: 'Dashboard', end: true },
    { to: '/admin',         icon: Users,            label: 'Users' },
    { to: '/teacher/exams', icon: BookOpen,         label: 'Exams' },
    { to: '/exams',         icon: GraduationCap,    label: 'All Exams' },
  ];

  const navItems = user?.role === 'admin' ? adminNav
    : user?.role === 'teacher' ? teacherNav
    : studentNav;

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/30 backdrop-blur-sm z-20 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ── Sidebar ── */}
      <aside className={`
        fixed lg:static inset-y-0 left-0 z-30 w-64 bg-white border-r border-gray-100
        flex flex-col transition-transform duration-300 ease-out
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        {/* Logo */}
        <div className="flex items-center gap-3 px-5 h-16 border-b border-gray-100 flex-shrink-0">
          <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-blue-700 rounded-xl flex items-center justify-center shadow-sm shadow-blue-200">
            <GraduationCap size={19} className="text-white" />
          </div>
          <div className="flex-1">
            <p className="font-bold text-gray-900 text-sm leading-tight">ExamPortal</p>
            <p className="text-xs text-gray-400">CBT System</p>
          </div>
          <button className="lg:hidden text-gray-400 hover:text-gray-600 p-1" onClick={() => setSidebarOpen(false)}>
            <X size={18} />
          </button>
        </div>

        {/* User card */}
        <div className="px-4 py-4 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-3 bg-gray-50 rounded-xl p-3">
            <div className="w-9 h-9 bg-gradient-to-br from-blue-400 to-blue-600 rounded-xl flex items-center justify-center text-white font-bold text-sm flex-shrink-0 shadow-sm">
              {user?.name?.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-gray-900 truncate leading-tight">{user?.name}</p>
              <span className={`text-xs px-2 py-0.5 rounded-md font-medium ${roleColor[user?.role]}`}>
                {roleLabel[user?.role]}
              </span>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-3 overflow-y-auto space-y-0.5">
          <SectionLabel>Menu</SectionLabel>
          {navItems.map(item => <NavItem key={item.to} {...item} />)}

          {(user?.role === 'teacher' || user?.role === 'admin') && (
            <>
              <SectionLabel>Quick Actions</SectionLabel>
              <NavLink
                to="/teacher/exams/new"
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium
                           text-blue-600 hover:bg-blue-50 transition-colors"
              >
                <PlusCircle size={17} />
                <span>Create Exam</span>
              </NavLink>
            </>
          )}
        </nav>

        {/* Bottom */}
        <div className="px-3 py-4 border-t border-gray-100 flex-shrink-0">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm font-medium
                       text-gray-500 hover:bg-red-50 hover:text-red-600 transition-colors"
          >
            <LogOut size={17} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* ── Main ── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Topbar */}
        <header className="bg-white border-b border-gray-100 h-16 px-4 lg:px-6 flex items-center gap-4 flex-shrink-0">
          <button
            className="lg:hidden p-2 rounded-xl text-gray-500 hover:bg-gray-100 transition-colors"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu size={20} />
          </button>

          {/* Breadcrumb */}
          <div className="flex-1 hidden sm:flex items-center gap-2 text-sm text-gray-400">
            <GraduationCap size={14} />
            <ChevronRight size={12} />
            <span className="text-gray-600 font-medium capitalize">
              {useLocation().pathname.split('/').filter(Boolean)[0] || 'dashboard'}
            </span>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <div className="hidden sm:flex items-center gap-2 bg-gray-50 border border-gray-100 rounded-xl px-3 py-2">
              <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
              <span className="text-xs text-gray-500 font-medium">{user?.email}</span>
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto">
          <div className="p-4 lg:p-6 max-w-7xl mx-auto page-enter">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
