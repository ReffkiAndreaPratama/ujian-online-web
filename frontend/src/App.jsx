import React, { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { connectSocket, disconnectSocket } from './utils/socket';

// Pages
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import ExamList from './pages/ExamList';
import ExamPage from './pages/ExamPage';
import ResultPage from './pages/ResultPage';
import ResultsList from './pages/ResultsList';
import AdminPanel from './pages/AdminPanel';
import TeacherExams from './pages/TeacherExams';
import ExamEditor from './pages/ExamEditor';
import MonitorPage from './pages/MonitorPage';
import NotFound from './pages/NotFound';
import Layout from './components/Layout';

function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-gray-500 text-sm">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;

  return children;
}

function AppRoutes() {
  const { user } = useAuth();

  useEffect(() => {
    if (user) {
      const token = localStorage.getItem('token');
      connectSocket(token);
    } else {
      disconnectSocket();
    }
    return () => {};
  }, [user]);

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/dashboard" /> : <Login />} />
      <Route path="/register" element={user ? <Navigate to="/dashboard" /> : <Register />} />

      <Route path="/" element={
        <ProtectedRoute>
          <Layout />
        </ProtectedRoute>
      }>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="exams" element={<ExamList />} />
        <Route path="results" element={<ResultsList />} />
        <Route path="results/:examId/:studentId" element={<ResultPage />} />

        {/* Teacher routes */}
        <Route path="teacher/exams" element={
          <ProtectedRoute roles={['teacher', 'admin']}>
            <TeacherExams />
          </ProtectedRoute>
        } />
        <Route path="teacher/exams/new" element={
          <ProtectedRoute roles={['teacher', 'admin']}>
            <ExamEditor />
          </ProtectedRoute>
        } />
        <Route path="teacher/exams/:id/edit" element={
          <ProtectedRoute roles={['teacher', 'admin']}>
            <ExamEditor />
          </ProtectedRoute>
        } />
        <Route path="teacher/exams/:id/monitor" element={
          <ProtectedRoute roles={['teacher', 'admin']}>
            <MonitorPage />
          </ProtectedRoute>
        } />

        {/* Admin routes */}
        <Route path="admin" element={
          <ProtectedRoute roles={['admin']}>
            <AdminPanel />
          </ProtectedRoute>
        } />
      </Route>

      {/* Exam taking — fullscreen, no layout */}
      <Route path="/exam/:examId" element={
        <ProtectedRoute roles={['student']}>
          <ExamPage />
        </ProtectedRoute>
      } />

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            borderRadius: '10px',
            background: '#1f2937',
            color: '#fff',
            fontSize: '14px',
          },
          success: { iconTheme: { primary: '#22C55E', secondary: '#fff' } },
          error: { iconTheme: { primary: '#EF4444', secondary: '#fff' } },
        }}
      />
    </AuthProvider>
  );
}
