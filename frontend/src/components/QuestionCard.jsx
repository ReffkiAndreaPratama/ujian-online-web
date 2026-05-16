import React from 'react';
import { Flag, CheckCircle2, XCircle } from 'lucide-react';
import { getDifficultyColor } from '../utils/helpers';

export default function QuestionCard({
  question, questionNumber, totalQuestions,
  selectedAnswer, isMarked, onAnswer, onToggleMark, showResult = false,
}) {
  const options = [
    { key: 'A', value: question.option_a },
    { key: 'B', value: question.option_b },
    { key: 'C', value: question.option_c },
    { key: 'D', value: question.option_d },
  ].filter(o => o.value);

  const getStyle = (key) => {
    if (!showResult) {
      return selectedAnswer === key
        ? 'border-blue-500 bg-blue-50 shadow-sm shadow-blue-100'
        : 'border-gray-200 bg-white hover:border-blue-300 hover:bg-blue-50/40 cursor-pointer';
    }
    if (key === question.correct_answer)
      return 'border-emerald-400 bg-emerald-50';
    if (selectedAnswer === key)
      return 'border-red-400 bg-red-50';
    return 'border-gray-100 bg-gray-50 opacity-60';
  };

  const getKeyStyle = (key) => {
    if (!showResult) {
      return selectedAnswer === key
        ? 'bg-blue-600 text-white'
        : 'bg-gray-100 text-gray-500';
    }
    if (key === question.correct_answer) return 'bg-emerald-500 text-white';
    if (selectedAnswer === key)           return 'bg-red-400 text-white';
    return 'bg-gray-100 text-gray-400';
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-6 py-5 border-b border-gray-50">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                Q{questionNumber} / {totalQuestions}
              </span>
              {question.difficulty && (
                <span className={`badge ${getDifficultyColor(question.difficulty)}`}>
                  {question.difficulty}
                </span>
              )}
              {question.points && (
                <span className="badge badge-gray">{question.points} pt{question.points !== 1 ? 's' : ''}</span>
              )}
              {selectedAnswer && !showResult && (
                <span className="badge badge-green">
                  <CheckCircle2 size={10} /> Answered
                </span>
              )}
            </div>
            <p className="text-gray-900 font-semibold text-base leading-relaxed">
              {question.question_text}
            </p>
          </div>

          {!showResult && onToggleMark && (
            <button onClick={onToggleMark}
              className={`flex-shrink-0 p-2.5 rounded-xl transition-all ${
                isMarked
                  ? 'bg-amber-100 text-amber-600 shadow-sm'
                  : 'text-gray-300 hover:bg-amber-50 hover:text-amber-500'
              }`}
              title={isMarked ? 'Remove mark' : 'Mark for review'}>
              <Flag size={17} fill={isMarked ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>
      </div>

      {/* Options */}
      <div className="px-6 py-5 space-y-3">
        {options.map(({ key, value }) => (
          <button key={key}
            onClick={() => !showResult && onAnswer?.(key)}
            disabled={showResult}
            className={`w-full flex items-center gap-4 p-4 rounded-xl border-2 text-left
                        transition-all duration-150 ${getStyle(key)}`}>
            <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold
                              flex-shrink-0 transition-colors ${getKeyStyle(key)}`}>
              {key}
            </span>
            <span className="text-sm text-gray-700 leading-relaxed flex-1">{value}</span>

            {showResult && key === question.correct_answer && (
              <CheckCircle2 size={18} className="text-emerald-500 flex-shrink-0" />
            )}
            {showResult && selectedAnswer === key && key !== question.correct_answer && (
              <XCircle size={18} className="text-red-400 flex-shrink-0" />
            )}
          </button>
        ))}
      </div>

      {/* Explanation */}
      {showResult && question.explanation && (
        <div className="px-6 pb-5">
          <div className="bg-blue-50 border border-blue-100 rounded-xl p-4">
            <p className="text-xs font-bold text-blue-600 uppercase tracking-wider mb-1.5">💡 Explanation</p>
            <p className="text-sm text-blue-800 leading-relaxed">{question.explanation}</p>
          </div>
        </div>
      )}
    </div>
  );
}
