import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import {
  BookOpen, Users, TrendingUp, CheckCircle, Award,
  ArrowRight, Play, Clock, AlertCircle, BarChart2,
  PlusCircle, Eye
} from 'lucide-react';
import { formatDate, formatDuration, getExamStatus } from '../utils/helpers';

function StatCard({ icon: Icon, label, value, color, trend }) {
  const styles = {
    blue:   { bg: 'bg-blue-50',    icon: 'text-blue-600',   val: 'text-blue-700' },
    green:  { bg: 'bg-emerald-50', icon: 'text-emerald-600',val: 'text-emerald-700' },
    purple: { bg: 'bg-purple-50',  icon: 'text-purple-600', val: 'text-purple-700' },
    amber:  { bg: 'bg-amber-50',   icon: 'text-amber-600',  val: 'text-amber-700' },
    red:    { bg: 'bg-red-50',     icon: 'text-red-500',    val: 'text-red-600' },
  };
  const s = styles[color] || styles.blue;

  return (
    <div className="card group hover:shadow-md transition-all duration-200">
      <div className="flex items-start justify-between">
        <div className={`w-11 h-11 ${s.bg} rounded-xl flex items-center justify-center`}>
          <Icon size={20} className={s.icon} />
        </div>
        {trend && (
          <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg">
            {trend}
          </span>
        )}
      </div>
      <div className="mt-4">
        <p className={`text-3xl font-bold ${s.val}`}>{value ?? '—'}</p>
        <p className="text-sm text-gray-500 mt-1">{label}</p>
      </div>
    </div>
  );
}

function ExamStatusBadge({ exam }) {
  const s = getExamStatus(exam);
  const map = {
    green: 'badge-green',
    blue:  'badge-blue',
    red:   'badge-red',
    gray:  'badge-gray',
  };
  return <span className={`badge ${map[s.color]}`}>{s.label}</span>;
}

function Skeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="card"><div className="skeleton h-20 w-full" /></div>
        ))}
      </div>
      <div className="card"><div className="skeleton h-48 w-full" /></div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get('/users/dashboard-stats'), api.get('/exams')])
      .then(([s, e]) => { setStats(s.data.stats); setExams(e.data.exams?.slice(0, 6) || []); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Skeleton />;

  const isStudent = user?.role === 'student';
  const isTeacher = user?.role === 'teacher';
  const isAdmin   = user?.role === 'admin';

  const studentStats = [
    { icon: BookOpen,    label: 'Available Exams', value: stats?.availableExams, color: 'blue' },
    { icon: CheckCircle, label: 'Completed',        value: stats?.completedExams, color: 'green' },
    { icon: TrendingUp,  label: 'Avg Score',        value: stats?.avgScore ? `${stats.avgScore}%` : '—', color: 'purple' },
    { icon: Award,       label: 'Passed',           value: stats?.passedExams,    color: 'amber' },
  ];
  const teacherStats = [
    { icon: BookOpen,    label: 'My Exams',      value: stats?.myExams,       color: 'blue' },
    { icon: AlertCircle, label: 'Active Now',    value: stats?.activeExams,   color: 'green' },
    { icon: Users,       label: 'Students',      value: stats?.totalStudents, color: 'purple' },
    { icon: TrendingUp,  label: 'Avg Score',     value: stats?.avgScore ? `${stats.avgScore}%` : '—', color: 'amber' },
  ];
  const adminStats = [
    { icon: Users,       label: 'Total Users',  value: stats?.totalUsers,  color: 'blue' },
    { icon: BookOpen,    label: 'Total Exams',  value: stats?.totalExams,  color: 'green' },
    { icon: AlertCircle, label: 'Active Exams', value: stats?.activeExams, color: 'amber' },
    { icon: TrendingUp,  label: 'Avg Score',    value: stats?.avgScore ? `${stats.avgScore}%` : '—', color: 'purple' },
  ];

  const statCards = isAdmin ? adminStats : isTeacher ? teacherStats : studentStats;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'},{' '}
            <span className="text-blue-600">{user?.name?.split(' ')[0]}</span> 👋
          </h1>
          <p className="text-gray-400 text-sm mt-1">
            {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
        </div>
        {isStudent && (
          <Link to="/exams" className="btn-primary">
            <Play size={16} /> Browse Exams
          </Link>
        )}
        {(isTeacher || isAdmin) && (
          <Link to="/teacher/exams/new" className="btn-primary">
            <PlusCircle size={16} /> Create Exam
          </Link>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map(s => <StatCard key={s.label} {...s} />)}
      </div>

      {/* Exams list */}
      <div className="card">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="font-bold text-gray-900">
              {isStudent ? 'Available Exams' : 'Recent Exams'}
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">{exams.length} exams</p>
          </div>
          <Link
            to={isStudent ? '/exams' : '/teacher/exams'}
            className="flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-medium"
          >
            View all <ArrowRight size={14} />
          </Link>
        </div>

        {exams.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
              <BookOpen size={28} className="text-gray-300" />
            </div>
            <p className="text-gray-500 font-medium">No exams yet</p>
            <p className="text-gray-400 text-sm mt-1">
              {isStudent ? 'Check back later for available exams' : 'Create your first exam to get started'}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {exams.map(exam => {
              const status = getExamStatus(exam);
              const isActive = status.label === 'Active';
              const isSubmitted = exam.session_status === 'submitted';
              const isResume = exam.session_status === 'active';

              return (
                <div key={exam.id}
                  className="flex items-center gap-4 p-4 rounded-xl border border-gray-100
                             hover:border-blue-200 hover:bg-blue-50/30 transition-all duration-150 group">
                  {/* Icon */}
                  <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center flex-shrink-0
                                  group-hover:bg-blue-100 transition-colors">
                    <BookOpen size={17} className="text-blue-500" />
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-900 text-sm truncate">{exam.title}</p>
                    <div className="flex items-center gap-3 text-xs text-gray-400 mt-0.5">
                      {exam.subject_name && <span>{exam.subject_name}</span>}
                      <span className="flex items-center gap-1">
                        <Clock size={10} /> {formatDuration(exam.duration)}
                      </span>
                      <span>{exam.question_count || exam.total_questions} questions</span>
                    </div>
                  </div>

                  {/* Right */}
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <ExamStatusBadge exam={exam} />

                    {isStudent && (
                      isSubmitted ? (
                        <Link to={`/results/${exam.id}/${user.id}`}
                          className="btn-sm bg-gray-100 hover:bg-gray-200 text-gray-600 border-0">
                          <Eye size={13} /> Result
                        </Link>
                      ) : isResume ? (
                        <Link to={`/exam/${exam.id}`} className="btn-sm btn-primary">
                          <Play size={13} /> Resume
                        </Link>
                      ) : isActive ? (
                        <Link to={`/exam/${exam.id}`} className="btn-sm btn-primary">
                          <Play size={13} /> Start
                        </Link>
                      ) : null
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
