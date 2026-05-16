import React from 'react';

export default function QuestionPalette({ questions, answers, markedReview, currentIndex, onNavigate }) {
  const getStatus = (i) => {
    const q = questions[i];
    if (!q) return 'unanswered';
    if (markedReview[q.id]) return 'marked';
    if (answers[q.id])      return 'answered';
    return 'unanswered';
  };

  const answered  = questions.filter(q => answers[q.id]).length;
  const marked    = questions.filter(q => markedReview[q.id]).length;
  const unanswered = questions.length - answered;

  const legend = [
    { label: 'Answered',    count: answered,  cls: 'bg-blue-600 text-white' },
    { label: 'Marked',      count: marked,    cls: 'bg-amber-400 text-white' },
    { label: 'Not answered',count: unanswered,cls: 'bg-white border-2 border-gray-200 text-gray-500' },
  ];

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-gray-100 bg-gray-50/50">
        <h3 className="font-bold text-gray-800 text-sm">Question Palette</h3>
      </div>

      {/* Legend */}
      <div className="px-4 py-3 border-b border-gray-100 space-y-2">
        {legend.map(({ label, count, cls }) => (
          <div key={label} className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className={`w-5 h-5 rounded-md text-xs flex items-center justify-center font-bold ${cls}`} />
              <span className="text-xs text-gray-500">{label}</span>
            </div>
            <span className="text-xs font-bold text-gray-700">{count}</span>
          </div>
        ))}
      </div>

      {/* Grid */}
      <div className="p-4">
        <div className="grid grid-cols-5 gap-1.5">
          {questions.map((q, i) => {
            const status = getStatus(i);
            const isCurrent = i === currentIndex;
            return (
              <button key={q.id} onClick={() => onNavigate(i)}
                title={`Question ${i + 1}`}
                className={`q-btn
                  ${isCurrent                                  ? 'q-btn-current'   : ''}
                  ${!isCurrent && status === 'answered'        ? 'q-btn-answered'  : ''}
                  ${!isCurrent && status === 'marked'          ? 'q-btn-marked'    : ''}
                  ${!isCurrent && status === 'unanswered'      ? 'q-btn-unanswered': ''}
                `}>
                {i + 1}
              </button>
            );
          })}
        </div>
      </div>

      {/* Progress */}
      <div className="px-4 pb-4">
        <div className="flex justify-between text-xs text-gray-400 mb-1.5">
          <span>Progress</span>
          <span className="font-semibold text-gray-600">{answered}/{questions.length}</span>
        </div>
        <div className="progress-bar h-2">
          <div className="progress-fill bg-blue-600 h-2"
            style={{ width: `${questions.length > 0 ? (answered / questions.length) * 100 : 0}%` }} />
        </div>
      </div>
    </div>
  );
}
