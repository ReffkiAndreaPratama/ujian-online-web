import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import { getSocket } from '../utils/socket';
import Timer from '../components/Timer';
import QuestionCard from '../components/QuestionCard';
import QuestionPalette from '../components/QuestionPalette';
import Navigation from '../components/Navigation';
import Result from '../components/Result';
import toast from 'react-hot-toast';
import { AlertTriangle, Maximize2, Shield, Send, PanelRight, X, BookOpen } from 'lucide-react';

const MAX_VIOLATIONS = 5;

export default function ExamPage() {
  const { examId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [examData, setExamData]       = useState(null);
  const [questions, setQuestions]     = useState([]);
  const [session, setSession]         = useState(null);
  const [answers, setAnswers]         = useState({});
  const [markedReview, setMarkedReview] = useState({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [timeRemaining, setTimeRemaining] = useState(0);
  const [loading, setLoading]         = useState(true);
  const [submitting, setSubmitting]   = useState(false);
  const [result, setResult]           = useState(null);
  const [error, setError]             = useState(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [violations, setViolations]   = useState(0);
  const [violationMsg, setViolationMsg] = useState('');
  const [showViolation, setShowViolation] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const sessionRef   = useRef(null);
  const answersRef   = useRef({});
  const violationRef = useRef(0);
  const submittedRef = useRef(false);

  useEffect(() => { answersRef.current = answers; }, [answers]);
  useEffect(() => { sessionRef.current = session; }, [session]);

  // ── Start exam ──
  useEffect(() => {
    api.post('/session/start', { exam_id: examId })
      .then(res => {
        const { session, exam, questions: qs, savedAnswers, timeRemaining: tr } = res.data;
        setSession(session); setExamData(exam); setQuestions(qs); setTimeRemaining(tr);
        const map = {};
        savedAnswers.forEach(a => { if (a.selected_answer) map[a.question_id] = a.selected_answer; });
        setAnswers(map); answersRef.current = map;
        const socket = getSocket();
        if (socket) socket.emit('session:join', { sessionId: session.id, examId });
        requestFullscreen();
      })
      .catch(err => setError(err.response?.data?.message || 'Failed to start exam'))
      .finally(() => setLoading(false));

    return () => exitFullscreen();
  }, [examId]);

  // ── Anti-cheat: tab visibility ──
  useEffect(() => {
    const onHide = () => { if (document.hidden && sessionRef.current && !submittedRef.current) logViolation('tab_switch', 'Tab switched'); };
    const onBlur = () => { if (sessionRef.current && !submittedRef.current) logViolation('focus_loss', 'Window lost focus'); };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('blur', onBlur);
    return () => { document.removeEventListener('visibilitychange', onHide); window.removeEventListener('blur', onBlur); };
  }, []);

  // ── Anti-cheat: fullscreen ──
  useEffect(() => {
    const onFsChange = () => {
      const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
      setIsFullscreen(isFs);
      if (!isFs && sessionRef.current && !submittedRef.current) logViolation('fullscreen_exit', 'Exited fullscreen');
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => { document.removeEventListener('fullscreenchange', onFsChange); document.removeEventListener('webkitfullscreenchange', onFsChange); };
  }, []);

  // ── Anti-cheat: keyboard & copy ──
  useEffect(() => {
    const onCopy = (e) => { e.preventDefault(); logViolation('copy_paste', 'Copy attempted'); };
    const onKey  = (e) => {
      if (e.key === 'F12' || (e.ctrlKey && e.shiftKey && ['I','J','C'].includes(e.key)) || (e.ctrlKey && e.key === 'u')) e.preventDefault();
    };
    const onCtxMenu = (e) => e.preventDefault();
    document.addEventListener('copy', onCopy);
    document.addEventListener('keydown', onKey);
    document.addEventListener('contextmenu', onCtxMenu);
    return () => { document.removeEventListener('copy', onCopy); document.removeEventListener('keydown', onKey); document.removeEventListener('contextmenu', onCtxMenu); };
  }, []);

  const logViolation = useCallback(async (type, desc) => {
    if (!sessionRef.current || submittedRef.current) return;
    violationRef.current += 1;
    const count = violationRef.current;
    setViolations(count);

    const msgs = {
      tab_switch:      '⚠️ Tab switch detected! Stay on the exam.',
      fullscreen_exit: '⚠️ Fullscreen exited! Please re-enter fullscreen.',
      focus_loss:      '⚠️ Window focus lost!',
      copy_paste:      '⚠️ Copy/paste is not allowed.',
    };
    setViolationMsg(msgs[type] || '⚠️ Suspicious activity detected!');
    setShowViolation(true);
    setTimeout(() => setShowViolation(false), 4000);

    try {
      await api.post('/session/violation', { session_id: sessionRef.current.id, violation_type: type, description: desc });
    } catch {}

    const socket = getSocket();
    if (socket) socket.emit('session:violation', { sessionId: sessionRef.current.id, examId, violationType: type, count });

    if (count >= MAX_VIOLATIONS) {
      toast.error('Max violations reached. Auto-submitting...');
      setTimeout(() => handleSubmit(true), 2000);
    }
  }, [examId]);

  const requestFullscreen = () => {
    const el = document.documentElement;
    (el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen)?.call(el);
  };
  const exitFullscreen = () => {
    (document.exitFullscreen || document.webkitExitFullscreen)?.call(document).catch(() => {});
  };

  const handleAnswer = useCallback(async (answer) => {
    const q = questions[currentIndex];
    if (!q || !session) return;
    const newAnswers = { ...answersRef.current, [q.id]: answer };
    setAnswers(newAnswers); answersRef.current = newAnswers;
    try {
      await api.post('/session/save-answer', { session_id: session.id, question_id: q.id, selected_answer: answer });
    } catch {}
    const socket = getSocket();
    if (socket) socket.emit('session:progress', { sessionId: session.id, examId, answeredCount: Object.keys(newAnswers).length, totalQuestions: questions.length });
  }, [currentIndex, questions, session, examId]);

  const handleToggleMark = useCallback(async () => {
    const q = questions[currentIndex];
    if (!q || !session) return;
    const newVal = !markedReview[q.id];
    setMarkedReview(p => ({ ...p, [q.id]: newVal }));
    try { await api.post('/session/mark-review', { session_id: session.id, question_id: q.id, marked: newVal }); } catch {}
  }, [currentIndex, questions, session, markedReview]);

  const handleTimerTick   = useCallback((t) => setTimeRemaining(t), []);
  const handleTimerExpire = useCallback(() => { toast.error('Time is up! Submitting...'); handleSubmit(true); }, []);

  const handleSubmit = useCallback(async (forced = false) => {
    if (submittedRef.current || !session) return;
    submittedRef.current = true;
    setSubmitting(true); setShowConfirm(false);
    try {
      const res = await api.post('/session/submit', { session_id: session.id });
      const socket = getSocket();
      if (socket) socket.emit('session:submitted', { sessionId: session.id, examId });
      exitFullscreen();
      setResult(res.data.result);
      toast.success('Exam submitted!');
    } catch (err) {
      submittedRef.current = false;
      toast.error(err.response?.data?.message || 'Submit failed');
    } finally { setSubmitting(false); }
  }, [session, examId]);

  // ── Result screen ──
  if (result) return (
    <Result result={result}
      onViewDetails={() => navigate(`/results/${examId}/${user.id}`)}
      onGoHome={() => navigate('/dashboard')} />
  );

  // ── Loading ──
  if (loading) return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center">
      <div className="text-center">
        <div className="w-14 h-14 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-gray-600 font-semibold">Loading exam...</p>
        <p className="text-gray-400 text-sm mt-1">Please wait</p>
      </div>
    </div>
  );

  // ── Error ──
  if (error) return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-xl border border-gray-100 p-10 max-w-md w-full text-center">
        <div className="w-16 h-16 bg-red-100 rounded-2xl flex items-center justify-center mx-auto mb-5">
          <AlertTriangle size={30} className="text-red-500" />
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">Cannot Start Exam</h2>
        <p className="text-gray-500 mb-6">{error}</p>
        <button onClick={() => navigate('/exams')} className="btn-primary">Back to Exams</button>
      </div>
    </div>
  );

  const currentQuestion = questions[currentIndex];
  const answeredCount   = Object.keys(answers).length;

  return (
    <div className="exam-fullscreen bg-slate-50 select-none">

      {/* ── Violation toast ── */}
      {showViolation && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 violation-toast">
          <div className="flex items-center gap-3 bg-red-600 text-white px-5 py-3.5 rounded-2xl shadow-2xl shadow-red-300">
            <AlertTriangle size={18} className="flex-shrink-0" />
            <span className="font-semibold text-sm">{violationMsg}</span>
            <span className="bg-red-700 text-xs px-2 py-0.5 rounded-lg font-bold ml-1">
              {violations}/{MAX_VIOLATIONS}
            </span>
          </div>
        </div>
      )}

      {/* ── Submit confirm modal ── */}
      {showConfirm && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl p-8 max-w-sm w-full">
            <div className="w-14 h-14 bg-amber-100 rounded-2xl flex items-center justify-center mx-auto mb-5">
              <Send size={24} className="text-amber-600" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 text-center mb-2">Submit Exam?</h3>
            <p className="text-gray-500 text-sm text-center mb-1">
              You've answered <strong className="text-gray-800">{answeredCount}</strong> of{' '}
              <strong className="text-gray-800">{questions.length}</strong> questions.
            </p>
            {answeredCount < questions.length && (
              <p className="text-amber-600 text-sm text-center font-medium mb-4">
                ⚠️ {questions.length - answeredCount} question(s) still unanswered.
              </p>
            )}
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowConfirm(false)} className="btn-secondary flex-1 py-3">
                Continue
              </button>
              <button onClick={() => handleSubmit(false)} disabled={submitting}
                className="btn-success flex-1 py-3">
                {submitting
                  ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  : <><Send size={15} /> Submit</>
                }
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Header ── */}
      <div className="bg-white border-b border-gray-100 shadow-sm sticky top-0 z-10">
        <div className="flex items-center gap-3 px-4 lg:px-6 h-16">
          {/* Exam title */}
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="w-8 h-8 bg-blue-100 rounded-xl flex items-center justify-center flex-shrink-0">
              <BookOpen size={15} className="text-blue-600" />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-gray-900 text-sm truncate">{examData?.title}</p>
              <div className="flex items-center gap-2 text-xs text-gray-400">
                <Shield size={10} />
                <span>Secure Mode</span>
                {violations > 0 && (
                  <span className="text-red-500 font-semibold">• {violations} violation{violations !== 1 ? 's' : ''}</span>
                )}
              </div>
            </div>
          </div>

          {/* Timer */}
          <Timer timeRemaining={timeRemaining} onTick={handleTimerTick} onExpire={handleTimerExpire} />

          {/* Fullscreen btn */}
          {!isFullscreen && (
            <button onClick={requestFullscreen}
              className="hidden sm:flex items-center gap-1.5 text-xs font-semibold text-amber-600
                         bg-amber-50 border border-amber-200 px-3 py-2 rounded-xl hover:bg-amber-100 transition-colors">
              <Maximize2 size={13} /> Fullscreen
            </button>
          )}

          {/* Mobile palette toggle */}
          <button onClick={() => setPaletteOpen(v => !v)}
            className="lg:hidden p-2.5 rounded-xl text-gray-500 hover:bg-gray-100 transition-colors">
            {paletteOpen ? <X size={18} /> : <PanelRight size={18} />}
          </button>
        </div>

        {/* Progress bar */}
        <div className="h-1 bg-gray-100">
          <div className="h-1 bg-blue-500 transition-all duration-500"
            style={{ width: `${questions.length > 0 ? ((currentIndex + 1) / questions.length) * 100 : 0}%` }} />
        </div>
      </div>

      {/* ── Body ── */}
      <div className="flex h-[calc(100vh-65px)]">

        {/* Questions */}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-3xl mx-auto p-4 lg:p-6 space-y-4">
            {currentQuestion && (
              <QuestionCard
                question={currentQuestion}
                questionNumber={currentIndex + 1}
                totalQuestions={questions.length}
                selectedAnswer={answers[currentQuestion.id]}
                isMarked={markedReview[currentQuestion.id]}
                onAnswer={handleAnswer}
                onToggleMark={handleToggleMark}
              />
            )}
            <Navigation
              currentIndex={currentIndex}
              totalQuestions={questions.length}
              onPrev={() => setCurrentIndex(i => Math.max(0, i - 1))}
              onNext={() => setCurrentIndex(i => Math.min(questions.length - 1, i + 1))}
              onSubmit={() => setShowConfirm(true)}
              answeredCount={answeredCount}
            />
          </div>
        </div>

        {/* Palette sidebar */}
        <>
          {/* Mobile overlay */}
          {paletteOpen && (
            <div className="fixed inset-0 bg-black/30 z-30 lg:hidden" onClick={() => setPaletteOpen(false)} />
          )}
          <div className={`
            fixed right-0 top-[65px] bottom-0 w-72 bg-white border-l border-gray-100 shadow-xl
            overflow-y-auto z-40 transition-transform duration-300
            lg:relative lg:top-0 lg:shadow-none lg:translate-x-0 lg:flex-shrink-0
            ${paletteOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'}
          `}>
            <div className="p-4 space-y-4">
              <QuestionPalette
                questions={questions}
                answers={answers}
                markedReview={markedReview}
                currentIndex={currentIndex}
                onNavigate={(i) => { setCurrentIndex(i); setPaletteOpen(false); }}
              />
              <button onClick={() => setShowConfirm(true)} disabled={submitting}
                className="btn-success w-full py-3 text-base">
                <Send size={16} /> Submit Exam
              </button>
            </div>
          </div>
        </>
      </div>
    </div>
  );
}
