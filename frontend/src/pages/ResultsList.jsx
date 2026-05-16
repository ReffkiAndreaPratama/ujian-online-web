import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import { CheckCircle2, XCircle, Clock, BarChart2, Eye, TrendingUp, Award } from 'lucide-react';
import { formatDate, formatTime, getScoreBg } from '../utils/helpers';

export default function ResultsList() {
  const { user } = useAuth();
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/results/my').then(r => setResults(r.data.results || [])).catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="space-y-4">
      <div className="skeleton h-10 w-48 rounded-xl" />
      <div className="grid grid-cols-3 gap-4">{[...Array(3)].map((_, i) => <div key={i} className="skeleton h-24 rounded-2xl" />)}</div>
      {[...Array(4)].map((_, i) => <div key={i} className="skeleton h-20 rounded-2xl" />)}
    </div>
  );

  const avg    = results.length ? (results.reduce((s, r) => s + parseFloat(r.score), 0) / results.length).toFixed(1) : 0;
  const passed = results.filter(r => r.passed).length;

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">My Results</h1>
          <p className="page-subtitle">{results.length} exam{results.length !== 1 ? 's' : ''} completed</p>
        </div>
      </div>

      {/* Summary */}
      {results.length > 0 && (
        <div className="grid grid-cols-3 gap-4">
          {[
            { icon: BarChart2,   label: 'Total Exams', value: results.length, color: 'blue' },
            { icon: Award,       label: 'Passed',      value: passed,         color: 'green' },
            { icon: TrendingUp,  label: 'Avg Score',   value: `${avg}%`,      color: 'purple' },
          ].map(({ icon: Icon, label, value, color }) => {
            const s = { blue:'bg-blue-50 text-blue-600', green:'bg-emerald-50 text-emerald-600', purple:'bg-purple-50 text-purple-600' };
            return (
              <div key={label} className="card text-center">
                <div className={`w-10 h-10 ${s[color]} rounded-xl flex items-center justify-center mx-auto mb-3`}>
                  <Icon size={18} />
                </div>
                <p className="text-2xl font-black text-gray-900">{value}</p>
                <p className="text-xs text-gray-500 mt-1">{label}</p>
              </div>
            );
          })}
        </div>
      )}

      {results.length === 0 ? (
        <div className="card text-center py-20">
          <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <BarChart2 size={28} className="text-gray-300" />
          </div>
          <p className="text-gray-600 font-semibold text-lg">No results yet</p>
          <p className="text-gray-400 text-sm mt-1 mb-6">Complete an exam to see your results here</p>
          <Link to="/exams" className="btn-primary">Browse Exams</Link>
        </div>
      ) : (
        <div className="space-y-3">
          {results.map(r => (
            <div key={r.id} className="card hover:shadow-md transition-all duration-200">
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 ${
                  r.passed ? 'bg-emerald-100' : 'bg-red-100'
                }`}>
                  {r.passed
                    ? <CheckCircle2 size={22} className="text-emerald-600" />
                    : <XCircle size={22} className="text-red-500" />
                  }
                </div>

                <div className="flex-1 min-w-0">
                  <p className="font-bold text-gray-900 truncate">{r.exam_title}</p>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-gray-400 mt-1">
                    <span>{formatDate(r.submitted_at)}</span>
                    {r.subject_name && <span className="badge badge-blue">{r.subject_name}</span>}
                    <span className="flex items-center gap-1"><Clock size={10} />{formatTime(r.time_taken||0)}</span>
                    <span>{r.correct_answers}/{r.total_questions} correct</span>
                  </div>
                </div>

                <div className="flex items-center gap-3 flex-shrink-0">
                  <div className="text-right hidden sm:block">
                    <div className={`text-2xl font-black ${r.passed ? 'text-emerald-600' : 'text-red-500'}`}>
                      {parseFloat(r.score).toFixed(0)}%
                    </div>
                    <p className={`text-xs font-semibold ${r.passed ? 'text-emerald-500' : 'text-red-400'}`}>
                      {r.passed ? 'Passed' : 'Failed'}
                    </p>
                  </div>
                  <Link to={`/results/${r.exam_id}/${user.id}`}
                    className="p-2.5 rounded-xl text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                    title="View details">
                    <Eye size={17} />
                  </Link>
                </div>
              </div>

              {/* Score bar */}
              <div className="mt-4 pt-4 border-t border-gray-50">
                <div className="progress-bar h-1.5">
                  <div className={`progress-fill h-1.5 ${r.passed ? 'bg-emerald-500' : 'bg-red-400'}`}
                    style={{ width: `${r.score}%` }} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
