import React from 'react';
import { ChevronLeft, ChevronRight, Send } from 'lucide-react';

export default function Navigation({ currentIndex, totalQuestions, onPrev, onNext, onSubmit, answeredCount }) {
  const isFirst = currentIndex === 0;
  const isLast  = currentIndex === totalQuestions - 1;
  const unanswered = totalQuestions - answeredCount;

  return (
    <div className="flex items-center justify-between gap-4 bg-white rounded-2xl border border-gray-100 shadow-sm px-5 py-4">
      <button onClick={onPrev} disabled={isFirst}
        className="btn-secondary disabled:opacity-30 disabled:cursor-not-allowed">
        <ChevronLeft size={16} /> Prev
      </button>

      <div className="text-center">
        <p className="text-sm font-bold text-gray-800">
          {currentIndex + 1} <span className="text-gray-300 font-normal">/</span> {totalQuestions}
        </p>
        {unanswered > 0 && (
          <p className="text-xs text-amber-500 font-medium mt-0.5">{unanswered} unanswered</p>
        )}
      </div>

      {!isLast ? (
        <button onClick={onNext} className="btn-primary">
          Next <ChevronRight size={16} />
        </button>
      ) : (
        <button onClick={onSubmit}
          className="btn-success px-5">
          <Send size={15} /> Submit
        </button>
      )}
    </div>
  );
}
