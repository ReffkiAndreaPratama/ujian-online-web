import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { GraduationCap, Eye, EyeOff, LogIn, Zap } from 'lucide-react';
import toast from 'react-hot-toast';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await login(form.email, form.password);
      toast.success(`Welcome back, ${user.name.split(' ')[0]}!`);
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (role) => {
    const d = {
      admin:   { email: 'admin@examportal.com',   password: 'Admin@123' },
      teacher: { email: 'teacher@examportal.com', password: 'Admin@123' },
      student: { email: 'student@examportal.com', password: 'Admin@123' },
    };
    setForm(d[role]);
  };

  return (
    <div className="min-h-screen flex">
      {/* Left panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 flex-col justify-between p-12 relative overflow-hidden">
        {/* Background decoration */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute -top-24 -right-24 w-96 h-96 bg-white/5 rounded-full" />
          <div className="absolute -bottom-32 -left-16 w-80 h-80 bg-white/5 rounded-full" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-white/3 rounded-full" />
        </div>

        <div className="relative">
          <div className="flex items-center gap-3 mb-16">
            <div className="w-10 h-10 bg-white/20 backdrop-blur rounded-xl flex items-center justify-center">
              <GraduationCap size={22} className="text-white" />
            </div>
            <span className="text-white font-bold text-lg">ExamPortal</span>
          </div>

          <h1 className="text-4xl font-bold text-white leading-tight mb-4">
            The smarter way<br />to run exams.
          </h1>
          <p className="text-blue-200 text-lg leading-relaxed">
            Computer-based testing with real-time monitoring, auto-grading, and built-in anti-cheat.
          </p>
        </div>

        <div className="relative grid grid-cols-2 gap-4">
          {[
            { label: 'Auto Grading',       desc: 'Instant results' },
            { label: 'Anti-Cheat',         desc: 'Tab & fullscreen guard' },
            { label: 'Live Monitoring',    desc: 'Real-time dashboard' },
            { label: 'Analytics',          desc: 'Score insights' },
          ].map(f => (
            <div key={f.label} className="bg-white/10 backdrop-blur rounded-xl p-4">
              <p className="text-white font-semibold text-sm">{f.label}</p>
              <p className="text-blue-200 text-xs mt-0.5">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center p-6 bg-slate-50">
        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center">
              <GraduationCap size={20} className="text-white" />
            </div>
            <span className="font-bold text-gray-900 text-lg">ExamPortal</span>
          </div>

          <div className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900">Sign in</h2>
            <p className="text-gray-500 text-sm mt-1">Enter your credentials to continue</p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8">
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="label">Email address</label>
                <input
                  type="email"
                  className="input"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  required autoComplete="email"
                />
              </div>

              <div>
                <label className="label">Password</label>
                <div className="relative">
                  <input
                    type={showPw ? 'text' : 'password'}
                    className="input pr-11"
                    placeholder="••••••••"
                    value={form.password}
                    onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                    required autoComplete="current-password"
                  />
                  <button
                    type="button"
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 rounded-lg"
                    onClick={() => setShowPw(v => !v)}
                  >
                    {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={loading} className="btn-primary w-full py-3 text-base">
                {loading
                  ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  : <><LogIn size={18} /> Sign In</>
                }
              </button>
            </form>

            {/* Demo accounts */}
            <div className="mt-6 pt-6 border-t border-gray-100">
              <div className="flex items-center gap-2 mb-3">
                <Zap size={13} className="text-amber-500" />
                <p className="text-xs font-semibold text-gray-500">Quick demo access</p>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { role: 'admin',   color: 'hover:bg-purple-50 hover:border-purple-200 hover:text-purple-700' },
                  { role: 'teacher', color: 'hover:bg-blue-50 hover:border-blue-200 hover:text-blue-700' },
                  { role: 'student', color: 'hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-700' },
                ].map(({ role, color }) => (
                  <button
                    key={role}
                    onClick={() => fillDemo(role)}
                    className={`text-xs py-2.5 px-3 rounded-xl border border-gray-200 text-gray-500
                                transition-all duration-150 capitalize font-medium ${color}`}
                  >
                    {role}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <p className="text-center text-sm text-gray-500 mt-5">
            Don't have an account?{' '}
            <Link to="/register" className="text-blue-600 hover:text-blue-700 font-semibold">
              Register
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
