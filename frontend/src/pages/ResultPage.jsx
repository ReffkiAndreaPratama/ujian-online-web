import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import QuestionCard from '../components/QuestionCard';
import { CheckCircle2, XCircle, Clock, Award, AlertTriangle, ChevronLeft, Shield, TrendingUp } from 'lucide-react';
import { formatTime, getScoreBg, getDifficultyColor } from '../utils/helpers';

export default function ResultPage() {
  const { examId, studentId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('overview');

  useEffect(() => {
    api.get(`/results/${examId}/${studentId}`)
      .then(r => setResult(r.data.result))
      .catch(() => navigate(-1))
      .finally(() => setLoading(false));
  }, [examId, studentId]);

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
  if (!result) return null;

  const { score, passed, correct_answers, wrong_answers, unanswered, total_questions, time_taken } = result;
  const pct = parseFloat(score).toFixed(1);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Back */}
      <button onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 font-medium">
        <ChevronLeft size={16} /> Back
      </button>

      {/* Hero card */}
      <div className={`rounded-3xl overflow-hidden border ${passed ? 'border-emerald-200' : 'border-red-200'}`}>
        <div className={`px-8 py-8 ${passed
          ? 'bg-gradient-to-r from-emerald-500 to-emerald-600'
          : 'bg-gradient-to-r from-red-500 to-red-600'}`}>
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="w-20 h-20 bg-white/20 backdrop-blur rounded-2xl flex items-center justify-center flex-shrink-0">
              {passed
                ? <Award size={36} className="text-white" />
                : <XCircle size={36} className="text-white" />
              }
            </div>
            <div className="flex-1">
              <h1 className="text-2xl font-black text-white">{result.exam_title}</h1>
              {result.student_name && user?.role !== 'student' && (
                <p className="text-white/70 text-sm mt-0.5">Student: {result.student_name}</p>
              )}
              <div className="flex flex-wrap gap-2 mt-3">
                <span className="bg-white/20 text-white text-sm font-bold px-3 py-1 rounded-xl">
                  {passed ? '✓ Passed' : '✗ Failed'}
                </span>
                <span className="bg-white/20 text-white text-sm font-bold px-3 py-1 rounded-xl">
                  Score: {pct}%
                </span>
                {result.subject_name && (
                  <span className="bg-white/20 text-white text-sm px-3 py-1 rounded-xl">
                    {result.subject_name}
                  </span>
                )}
              </div>
            </div>
            <div className="text-right flex-shrink-0">
              <p className="text-5xl font-black text-white">{Math.round(score)}%</p>
              <p className="text-white/70 text-sm">Final Score</p>
            </div>
          </div>
        </div>

        {/* Stats row */}
        <div className="bg-white grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-gray-100">
          {[
            { icon: CheckCircle2, label: 'Correct',  value: correct_answers, color: 'text-emerald-600' },
            { icon: XCircle,      label: 'Wrong',    value: wrong_answers,   color: 'text-red-500' },
            { icon: AlertTriangle,label: 'Skipped',  value: unanswered,      color: 'text-amber-600' },
            { icon: Clock,        label: 'Time',     value: formatTime(time_taken||0), color: 'text-blue-600' },
          ].map(({ icon: Icon, label, value, color }) => (
            <div key={label} className="flex flex-col items-center py-5 px-4">
              <Icon size={20} className={`${color} mb-2`} />
              <p className={`text-2xl font-black ${color}`}>{value}</p>
              <p className="text-xs text-gray-400 mt-0.5">{label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Violations */}
      {result.violations?.length > 0 && (
        <div className="card border-amber-200 bg-amber-50">
          <div className="flex items-center gap-2 mb-3">
            <Shield size={17} className="text-amber-600" />
            <h3 className="font-bold text-amber-800">Integrity Report</h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {result.violations.map(v => (
              <div key={v.violation_type} className="bg-white rounded-xl p-3 text-center border border-amber-100">
                <p className="text-xl font-black text-amber-600">{v.count}x</p>
                <p className="text-xs text-amber-700 capitalize mt-0.5">{v.violation_type.replace('_', ' ')}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tabs */}
      {result.breakdown && (
        <div>
          <div className="flex gap-1 bg-gray-100 p-1 rounded-2xl w-fit mb-5">
            {['overview', 'breakdown'].map(t => (
              <button key={t} onClick={() => setTab(t)}
                className={`px-5 py-2.5 rounded-xl text-sm font-semibold capitalize transition-all ${
                  tab === t ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                }`}>
                {t}
              </button>
            ))}
          </div>

          {tab === 'overview' && (
            <div className="card space-y-5">
              <h3 className="font-bold text-gray-900">Performance Summary</h3>
              {[
                { label: 'Score',      value: score,      max: 100, color: passed ? 'bg-emerald-500' : 'bg-red-400' },
                { label: 'Accuracy',   value: correct_answers + wrong_answers > 0 ? (correct_answers / (correct_answers + wrong_answers)) * 100 : 0, max: 100, color: 'bg-blue-500' },
                { label: 'Completion', value: total_questions > 0 ? ((total_questions - unanswered) / total_questions) * 100 : 0, max: 100, color: 'bg-purple-500' },
              ].map(({ label, value, color }) => (
                <div key={label}>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="font-medium text-gray-700">{label}</span>
                    <span className="font-bold text-gray-900">{Math.round(value)}%</span>
                  </div>
                  <div className="progress-bar h-3">
                    <div className={`progress-fill h-3 ${color}`} style={{ width: `${value}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'breakdown' && (
            <div className="space-y-4">
              {result.breakdown.map((q, i) => (
                <QuestionCard key={q.id} question={q} questionNumber={i+1}
                  totalQuestions={result.breakdown.length}
                  selectedAnswer={q.selected_answer} showResult={true} />
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex gap-3">
        <Link to="/exams" className="btn-primary flex-1 justify-center py-3 text-base">Take Another Exam</Link>
        <Link to="/results" className="btn-secondary flex-1 justify-center py-3 text-base">All Results</Link>
      </div>
    </div>
  );
}
