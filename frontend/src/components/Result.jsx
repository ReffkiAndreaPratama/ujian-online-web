import React from 'react';
import { CheckCircle2, XCircle, Clock, Award, AlertTriangle, TrendingUp } from 'lucide-react';
import { formatTime } from '../utils/helpers';

export default function Result({ result, onViewDetails, onGoHome }) {
  const { score, passed, correctAnswers, wrongAnswers, unanswered, totalQuestions, timeTaken } = result;
  const pct = Math.round(score);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Score ring card */}
        <div className={`rounded-3xl overflow-hidden shadow-xl border ${
          passed ? 'border-emerald-200' : 'border-red-200'
        }`}>
          {/* Top gradient */}
          <div className={`px-8 pt-10 pb-8 text-center ${
            passed
              ? 'bg-gradient-to-br from-emerald-500 to-emerald-600'
              : 'bg-gradient-to-br from-red-500 to-red-600'
          }`}>
            {/* Score circle */}
            <div className="relative w-32 h-32 mx-auto mb-5">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                <circle cx="60" cy="60" r="54" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="10" />
                <circle cx="60" cy="60" r="54" fill="none" stroke="white" strokeWidth="10"
                  strokeDasharray={`${2 * Math.PI * 54}`}
                  strokeDashoffset={`${2 * Math.PI * 54 * (1 - pct / 100)}`}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dashoffset 1s ease-out' }} />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-black text-white">{pct}%</span>
                <span className="text-white/70 text-xs font-medium">Score</span>
              </div>
            </div>

            <h2 className="text-2xl font-black text-white mb-1">
              {passed ? '🎉 Congratulations!' : '😔 Not Passed'}
            </h2>
            <p className="text-white/80 text-sm">
              {passed ? 'You passed the exam successfully!' : 'Keep practicing and try again.'}
            </p>
          </div>

          {/* Stats */}
          <div className="bg-white px-6 py-6">
            <div className="grid grid-cols-2 gap-3 mb-6">
              {[
                { icon: CheckCircle2, label: 'Correct',  value: correctAnswers, color: 'text-emerald-600', bg: 'bg-emerald-50' },
                { icon: XCircle,      label: 'Wrong',    value: wrongAnswers,   color: 'text-red-500',     bg: 'bg-red-50' },
                { icon: AlertTriangle,label: 'Skipped',  value: unanswered,     color: 'text-amber-600',   bg: 'bg-amber-50' },
                { icon: Clock,        label: 'Time',     value: formatTime(timeTaken || 0), color: 'text-blue-600', bg: 'bg-blue-50' },
              ].map(({ icon: Icon, label, value, color, bg }) => (
                <div key={label} className={`${bg} rounded-2xl p-4 text-center`}>
                  <Icon size={20} className={`${color} mx-auto mb-2`} />
                  <p className={`text-xl font-black ${color}`}>{value}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{label}</p>
                </div>
              ))}
            </div>

            {/* Accuracy bar */}
            <div className="mb-6">
              <div className="flex justify-between text-xs text-gray-500 mb-1.5">
                <span className="font-medium">Accuracy</span>
                <span className="font-bold text-gray-700">
                  {correctAnswers + wrongAnswers > 0
                    ? Math.round((correctAnswers / (correctAnswers + wrongAnswers)) * 100)
                    : 0}%
                </span>
              </div>
              <div className="progress-bar h-2.5">
                <div className={`progress-fill h-2.5 ${passed ? 'bg-emerald-500' : 'bg-red-400'}`}
                  style={{ width: `${correctAnswers + wrongAnswers > 0 ? (correctAnswers / (correctAnswers + wrongAnswers)) * 100 : 0}%` }} />
              </div>
            </div>

            {/* Buttons */}
            <div className="space-y-2.5">
              {onViewDetails && (
                <button onClick={onViewDetails} className="btn-primary w-full py-3 text-base">
                  <TrendingUp size={17} /> View Detailed Results
                </button>
              )}
              <button onClick={onGoHome} className="btn-secondary w-full py-3 text-base">
                Back to Dashboard
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
