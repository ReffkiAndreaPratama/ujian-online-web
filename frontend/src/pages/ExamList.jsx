import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import { BookOpen, Clock, Search, Play, Eye, CheckCircle, Filter } from 'lucide-react';
import { formatDate, formatDuration, getExamStatus } from '../utils/helpers';

function ExamCard({ exam, user }) {
  const status = getExamStatus(exam);
  const isActive    = status.label === 'Active';
  const isSubmitted = exam.session_status === 'submitted';
  const isResume    = exam.session_status === 'active';

  const statusStyle = {
    green: 'badge-green',
    blue:  'badge-blue',
    red:   'badge-red',
    gray:  'badge-gray',
  };

  return (
    <div className="card flex flex-col hover:shadow-md transition-all duration-200 hover:-translate-y-0.5">
      {/* Top */}
      <div className="flex items-start justify-between mb-4">
        <div className="w-11 h-11 bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl flex items-center justify-center">
          <BookOpen size={19} className="text-blue-600" />
        </div>
        <span className={`badge ${statusStyle[status.color]}`}>{status.label}</span>
      </div>

      {/* Title */}
      <h3 className="font-bold text-gray-900 text-base leading-snug mb-1 line-clamp-2">{exam.title}</h3>
      {exam.description && (
        <p className="text-sm text-gray-400 mb-3 line-clamp-2 leading-relaxed">{exam.description}</p>
      )}

      {/* Meta */}
      <div className="flex flex-wrap gap-2 mb-4">
        {exam.subject_name && (
          <span className="badge badge-blue">{exam.subject_name}</span>
        )}
        <span className="badge badge-gray">
          <Clock size={10} /> {formatDuration(exam.duration)}
        </span>
        <span className="badge badge-gray">
          {exam.question_count || exam.total_questions} questions
        </span>
      </div>

      {/* Schedule */}
      <div className="text-xs text-gray-400 space-y-1 mb-5 bg-gray-50 rounded-xl p-3">
        <div className="flex justify-between">
          <span>Start</span>
          <span className="font-medium text-gray-600">{formatDate(exam.start_time)}</span>
        </div>
        <div className="flex justify-between">
          <span>End</span>
          <span className="font-medium text-gray-600">{formatDate(exam.end_time)}</span>
        </div>
        {exam.passing_score && (
          <div className="flex justify-between">
            <span>Pass score</span>
            <span className="font-medium text-gray-600">{exam.passing_score}%</span>
          </div>
        )}
      </div>

      {/* Action */}
      <div className="mt-auto">
        {user?.role === 'student' ? (
          isSubmitted ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-emerald-600 text-sm font-semibold">
                <CheckCircle size={15} />
                Score: {parseFloat(exam.my_score || 0).toFixed(0)}%
              </div>
              <Link to={`/results/${exam.id}/${user.id}`}
                className="btn-secondary w-full justify-center">
                <Eye size={15} /> View Results
              </Link>
            </div>
          ) : isResume ? (
            <Link to={`/exam/${exam.id}`} className="btn-primary w-full justify-center">
              <Play size={15} /> Resume Exam
            </Link>
          ) : isActive ? (
            <Link to={`/exam/${exam.id}`} className="btn-primary w-full justify-center">
              <Play size={15} /> Start Exam
            </Link>
          ) : (
            <button disabled
              className="w-full py-2.5 rounded-xl border border-gray-200 text-gray-400 text-sm font-medium cursor-not-allowed bg-gray-50">
              {status.label === 'Upcoming' ? '⏳ Not started yet' : '🔒 Exam ended'}
            </button>
          )
        ) : (
          <Link to={`/teacher/exams/${exam.id}/edit`}
            className="btn-secondary w-full justify-center">
            <Eye size={15} /> View / Edit
          </Link>
        )}
      </div>
    </div>
  );
}

export default function ExamList() {
  const { user } = useAuth();
  const [exams, setExams] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    api.get('/exams')
      .then(res => { setExams(res.data.exams || []); setFiltered(res.data.exams || []); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    let r = exams;
    if (search) r = r.filter(e =>
      e.title.toLowerCase().includes(search.toLowerCase()) ||
      e.subject_name?.toLowerCase().includes(search.toLowerCase())
    );
    if (statusFilter !== 'all') r = r.filter(e => getExamStatus(e).label.toLowerCase() === statusFilter);
    setFiltered(r);
  }, [search, statusFilter, exams]);

  if (loading) return (
    <div className="space-y-6">
      <div className="skeleton h-10 w-64 rounded-xl" />
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {[...Array(6)].map((_, i) => <div key={i} className="skeleton h-64 rounded-2xl" />)}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">{user?.role === 'student' ? 'Available Exams' : 'All Exams'}</h1>
          <p className="page-subtitle">{filtered.length} exam{filtered.length !== 1 ? 's' : ''} found</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input type="text" className="input pl-10" placeholder="Search exams or subjects..."
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <div className="relative">
          <Filter size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <select className="input pl-9 sm:w-44 appearance-none"
            value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="upcoming">Upcoming</option>
            <option value="expired">Expired</option>
          </select>
        </div>
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="card text-center py-20">
          <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <BookOpen size={28} className="text-gray-300" />
          </div>
          <p className="text-gray-600 font-semibold">No exams found</p>
          <p className="text-gray-400 text-sm mt-1">Try adjusting your search or filters</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(exam => <ExamCard key={exam.id} exam={exam} user={user} />)}
        </div>
      )}
    </div>
  );
}
