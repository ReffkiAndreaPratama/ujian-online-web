import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import { BookOpen, Plus, Edit2, Trash2, BarChart2, Monitor, Users, Clock, Eye } from 'lucide-react';
import { formatDate, formatDuration, getExamStatus } from '../utils/helpers';
import toast from 'react-hot-toast';

export default function TeacherExams() {
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchExams = () => {
    api.get('/exams').then(r => setExams(r.data.exams || [])).catch(console.error).finally(() => setLoading(false));
  };
  useEffect(fetchExams, []);

  const handleDelete = async (id, title) => {
    if (!window.confirm(`Delete "${title}"? This cannot be undone.`)) return;
    try { await api.delete(`/exams/${id}`); toast.success('Exam deleted'); fetchExams(); }
    catch (err) { toast.error(err.response?.data?.message || 'Delete failed'); }
  };

  const handleTogglePublish = async (exam) => {
    const newStatus = exam.status === 'draft' ? 'published' : 'draft';
    try {
      await api.put(`/exams/${exam.id}`, { ...exam, status: newStatus });
      toast.success(newStatus === 'published' ? 'Exam published!' : 'Exam unpublished');
      fetchExams();
    } catch { toast.error('Failed to update'); }
  };

  const statusBadge = (exam) => {
    const s = getExamStatus(exam);
    const map = { green: 'badge-green', blue: 'badge-blue', red: 'badge-red', gray: 'badge-gray' };
    return <span className={`badge ${map[s.color]}`}>{s.label}</span>;
  };

  if (loading) return (
    <div className="space-y-4">
      {[...Array(3)].map((_, i) => <div key={i} className="skeleton h-32 rounded-2xl" />)}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">My Exams</h1>
          <p className="page-subtitle">{exams.length} exam{exams.length !== 1 ? 's' : ''}</p>
        </div>
        <Link to="/teacher/exams/new" className="btn-primary">
          <Plus size={16} /> Create Exam
        </Link>
      </div>

      {exams.length === 0 ? (
        <div className="card text-center py-20">
          <div className="w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <BookOpen size={28} className="text-blue-400" />
          </div>
          <p className="text-gray-700 font-semibold text-lg">No exams yet</p>
          <p className="text-gray-400 text-sm mt-1 mb-6">Create your first exam to get started</p>
          <Link to="/teacher/exams/new" className="btn-primary">
            <Plus size={16} /> Create Exam
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {exams.map(exam => (
            <div key={exam.id} className="card hover:shadow-md transition-all duration-200">
              <div className="flex items-start gap-4">
                {/* Icon */}
                <div className="w-11 h-11 bg-blue-50 rounded-xl flex items-center justify-center flex-shrink-0">
                  <BookOpen size={19} className="text-blue-600" />
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div>
                      <h3 className="font-bold text-gray-900 text-base">{exam.title}</h3>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-gray-400 mt-1">
                        <span className="flex items-center gap-1"><Clock size={11} />{formatDuration(exam.duration)}</span>
                        <span>{exam.question_count || exam.total_questions} questions</span>
                        {exam.subject_name && <span className="badge badge-blue">{exam.subject_name}</span>}
                      </div>
                      <p className="text-xs text-gray-400 mt-1">
                        {formatDate(exam.start_time)} → {formatDate(exam.end_time)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {statusBadge(exam)}
                    </div>
                  </div>

                  {/* Stats row */}
                  {(exam.active_students > 0 || exam.completed_count > 0) && (
                    <div className="flex gap-4 mt-3 pt-3 border-t border-gray-50">
                      {exam.active_students > 0 && (
                        <div className="flex items-center gap-1.5 text-xs text-emerald-600 font-semibold">
                          <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
                          {exam.active_students} active
                        </div>
                      )}
                      {exam.completed_count > 0 && (
                        <div className="flex items-center gap-1.5 text-xs text-gray-500">
                          <BarChart2 size={12} />
                          {exam.completed_count} submitted
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 flex-shrink-0">
                  <Link to={`/teacher/exams/${exam.id}/monitor`}
                    className="p-2.5 rounded-xl text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                    title="Monitor">
                    <Monitor size={16} />
                  </Link>
                  <Link to={`/teacher/exams/${exam.id}/edit`}
                    className="p-2.5 rounded-xl text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                    title="Edit">
                    <Edit2 size={16} />
                  </Link>
                  <button onClick={() => handleDelete(exam.id, exam.title)}
                    className="p-2.5 rounded-xl text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                    title="Delete">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>

              {/* Publish bar */}
              <div className="mt-4 pt-4 border-t border-gray-50 flex items-center justify-between">
                <p className="text-xs text-gray-400">
                  {exam.status === 'draft'
                    ? '📝 Draft — not visible to students'
                    : '✅ Published — students can see this exam'}
                </p>
                <button onClick={() => handleTogglePublish(exam)}
                  className={`text-xs px-4 py-1.5 rounded-xl font-semibold transition-all ${
                    exam.status === 'draft'
                      ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-sm shadow-blue-200'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}>
                  {exam.status === 'draft' ? 'Publish' : 'Unpublish'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
