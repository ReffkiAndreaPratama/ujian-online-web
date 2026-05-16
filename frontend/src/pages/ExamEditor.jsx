import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { Plus, Trash2, Save, ChevronLeft, Settings, List, CheckCircle2, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';

const EMPTY_Q = { question_text:'', option_a:'', option_b:'', option_c:'', option_d:'', correct_answer:'A', difficulty:'medium', points:1, explanation:'' };

export default function ExamEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = !!id;

  const [tab, setTab]         = useState('details');
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving]   = useState(false);
  const [examId, setExamId]   = useState(id || null);

  const [form, setForm] = useState({
    title:'', description:'', subject_id:'', duration:60,
    start_time:'', end_time:'', passing_score:60,
    randomize_questions:true, randomize_options:false,
    allow_review:true, max_attempts:1, status:'draft',
  });
  const [questions, setQuestions] = useState([{ ...EMPTY_Q }]);

  useEffect(() => {
    api.get('/users/subjects').then(r => setSubjects(r.data.subjects || []));
    if (!isEdit) return;

    api.get(`/exams/${id}`)
      .then(r => {
        const e = r.data.exam;
        setForm({
          title: e.title||'', description: e.description||'', subject_id: e.subject_id||'',
          duration: e.duration||60, start_time: e.start_time?.slice(0,16)||'',
          end_time: e.end_time?.slice(0,16)||'', passing_score: e.passing_score||60,
          randomize_questions: !!e.randomize_questions, randomize_options: !!e.randomize_options,
          allow_review: !!e.allow_review, max_attempts: e.max_attempts||1, status: e.status||'draft',
        });
        const loadQs = (qs) => setQuestions(qs.length ? qs.map(q => ({
          id: q.id, question_text: q.question_text, option_a: q.option_a, option_b: q.option_b,
          option_c: q.option_c||'', option_d: q.option_d||'', correct_answer: q.correct_answer,
          difficulty: q.difficulty||'medium', points: q.points||1, explanation: q.explanation||'',
        })) : [{ ...EMPTY_Q }]);

        if (e.questions?.length) loadQs(e.questions);
        else api.get(`/questions/exam/${id}`).then(qr => loadQs(qr.data.questions || []));
      })
      .catch(() => navigate('/teacher/exams'))
      .finally(() => setLoading(false));
  }, [id]);

  const saveExam = async () => {
    if (!form.title || !form.start_time || !form.end_time) { toast.error('Fill in all required fields'); return; }
    setSaving(true);
    try {
      if (examId) {
        await api.put(`/exams/${examId}`, form);
        toast.success('Exam saved!');
      } else {
        const r = await api.post('/exams', form);
        setExamId(r.data.examId);
        toast.success('Exam created! Now add questions.');
        setTab('questions');
      }
    } catch (err) { toast.error(err.response?.data?.message || 'Save failed'); }
    finally { setSaving(false); }
  };

  const saveQuestions = async () => {
    if (!examId) { toast.error('Save exam details first'); setTab('details'); return; }
    if (questions.some(q => !q.question_text || !q.option_a || !q.option_b)) {
      toast.error('All questions need text and at least 2 options'); return;
    }
    setSaving(true);
    try {
      const existing = questions.filter(q => q.id);
      const newOnes  = questions.filter(q => !q.id);
      for (const q of existing) await api.put(`/questions/${q.id}`, { ...q, exam_id: examId });
      if (newOnes.length) await api.post('/questions/bulk', { exam_id: examId, questions: newOnes });
      toast.success('Questions saved!');
      navigate('/teacher/exams');
    } catch (err) { toast.error(err.response?.data?.message || 'Save failed'); }
    finally { setSaving(false); }
  };

  const updateQ = (i, k, v) => setQuestions(p => p.map((q, idx) => idx === i ? { ...q, [k]: v } : q));
  const addQ    = () => setQuestions(p => [...p, { ...EMPTY_Q }]);
  const removeQ = (i) => {
    if (questions.length === 1) { toast.error('Need at least 1 question'); return; }
    setQuestions(p => p.filter((_, idx) => idx !== i));
  };

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  const tabs = [
    { key: 'details',   icon: Settings,  label: 'Exam Details' },
    { key: 'questions', icon: List,       label: `Questions (${questions.length})` },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button onClick={() => navigate('/teacher/exams')}
          className="p-2.5 rounded-xl hover:bg-gray-100 text-gray-500 transition-colors">
          <ChevronLeft size={20} />
        </button>
        <div>
          <h1 className="page-title">{isEdit ? 'Edit Exam' : 'Create New Exam'}</h1>
          <p className="page-subtitle">{examId ? `ID: ${examId}` : 'Fill in the details below'}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-2xl w-fit">
        {tabs.map(({ key, icon: Icon, label }) => (
          <button key={key} onClick={() => setTab(key)}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
              tab === key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}>
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>

      {/* ── Details tab ── */}
      {tab === 'details' && (
        <div className="card space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="md:col-span-2">
              <label className="label">Exam Title *</label>
              <input className="input" placeholder="e.g., Mathematics Midterm Exam"
                value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
            </div>
            <div className="md:col-span-2">
              <label className="label">Description</label>
              <textarea className="input resize-none" rows={3} placeholder="Brief description..."
                value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
            </div>
            <div>
              <label className="label">Subject</label>
              <select className="input" value={form.subject_id} onChange={e => setForm(f => ({ ...f, subject_id: e.target.value }))}>
                <option value="">Select subject</option>
                {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Duration (minutes) *</label>
              <input type="number" className="input" min={1} max={480}
                value={form.duration} onChange={e => setForm(f => ({ ...f, duration: +e.target.value }))} />
            </div>
            <div>
              <label className="label">Start Time *</label>
              <input type="datetime-local" className="input"
                value={form.start_time} onChange={e => setForm(f => ({ ...f, start_time: e.target.value }))} />
            </div>
            <div>
              <label className="label">End Time *</label>
              <input type="datetime-local" className="input"
                value={form.end_time} onChange={e => setForm(f => ({ ...f, end_time: e.target.value }))} />
            </div>
            <div>
              <label className="label">Passing Score (%)</label>
              <input type="number" className="input" min={0} max={100}
                value={form.passing_score} onChange={e => setForm(f => ({ ...f, passing_score: +e.target.value }))} />
            </div>
            <div>
              <label className="label">Max Attempts</label>
              <input type="number" className="input" min={1} max={10}
                value={form.max_attempts} onChange={e => setForm(f => ({ ...f, max_attempts: +e.target.value }))} />
            </div>
          </div>

          {/* Options */}
          <div className="border-t border-gray-100 pt-5">
            <p className="text-sm font-bold text-gray-700 mb-3">Exam Options</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { key: 'randomize_questions', label: 'Randomize Questions', desc: 'Shuffle question order' },
                { key: 'randomize_options',   label: 'Randomize Options',   desc: 'Shuffle A/B/C/D order' },
                { key: 'allow_review',        label: 'Allow Review',        desc: 'Show answers after exam' },
              ].map(({ key, label, desc }) => (
                <label key={key}
                  className={`flex items-start gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    form[key] ? 'border-blue-400 bg-blue-50' : 'border-gray-200 hover:border-gray-300'
                  }`}>
                  <input type="checkbox" className="mt-0.5 w-4 h-4 text-blue-600 rounded"
                    checked={form[key]} onChange={e => setForm(f => ({ ...f, [key]: e.target.checked }))} />
                  <div>
                    <p className="text-sm font-semibold text-gray-800">{label}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{desc}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button onClick={() => navigate('/teacher/exams')} className="btn-secondary">Cancel</button>
            <button onClick={saveExam} disabled={saving} className="btn-primary">
              {saving ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Save size={16} />}
              {examId ? 'Save Changes' : 'Create & Continue'}
            </button>
          </div>
        </div>
      )}

      {/* ── Questions tab ── */}
      {tab === 'questions' && (
        <div className="space-y-4">
          {questions.map((q, i) => (
            <div key={i} className="card border-l-4 border-l-blue-500">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-blue-100 rounded-xl flex items-center justify-center text-blue-700 font-bold text-sm">
                    {i + 1}
                  </div>
                  <h3 className="font-bold text-gray-800">Question {i + 1}</h3>
                  {q.question_text && q.option_a && q.option_b && (
                    <CheckCircle2 size={16} className="text-emerald-500" />
                  )}
                </div>
                <button onClick={() => removeQ(i)}
                  className="p-2 rounded-xl text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors">
                  <Trash2 size={15} />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="label">Question Text *</label>
                  <textarea className="input resize-none" rows={3} placeholder="Enter your question..."
                    value={q.question_text} onChange={e => updateQ(i, 'question_text', e.target.value)} />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {['a','b','c','d'].map(opt => (
                    <div key={opt}>
                      <label className="label flex items-center gap-2">
                        <span className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold
                          ${q.correct_answer === opt.toUpperCase() ? 'bg-emerald-500 text-white' : 'bg-gray-100 text-gray-500'}`}>
                          {opt.toUpperCase()}
                        </span>
                        Option {opt.toUpperCase()} {opt === 'a' || opt === 'b' ? '*' : <span className="text-gray-400 font-normal">(optional)</span>}
                      </label>
                      <input type="text" className="input" placeholder={`Option ${opt.toUpperCase()}`}
                        value={q[`option_${opt}`]} onChange={e => updateQ(i, `option_${opt}`, e.target.value)} />
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="label">Correct Answer *</label>
                    <select className="input" value={q.correct_answer} onChange={e => updateQ(i, 'correct_answer', e.target.value)}>
                      {['A','B','C','D'].map(o => (
                        <option key={o} value={o}
                          disabled={(o === 'C' && !q.option_c) || (o === 'D' && !q.option_d)}>
                          Option {o}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label">Difficulty</label>
                    <select className="input" value={q.difficulty} onChange={e => updateQ(i, 'difficulty', e.target.value)}>
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Points</label>
                    <input type="number" className="input" min={0.5} step={0.5}
                      value={q.points} onChange={e => updateQ(i, 'points', +e.target.value)} />
                  </div>
                </div>

                <div>
                  <label className="label">Explanation <span className="text-gray-400 font-normal">(shown after exam)</span></label>
                  <input type="text" className="input" placeholder="Optional explanation for the correct answer..."
                    value={q.explanation} onChange={e => updateQ(i, 'explanation', e.target.value)} />
                </div>
              </div>
            </div>
          ))}

          {/* Add question */}
          <button onClick={addQ}
            className="w-full py-5 border-2 border-dashed border-gray-200 rounded-2xl
                       text-gray-400 hover:border-blue-400 hover:text-blue-500 hover:bg-blue-50/50
                       transition-all flex items-center justify-center gap-2 font-semibold">
            <Plus size={18} /> Add Question
          </button>

          <div className="flex justify-end gap-3">
            <button onClick={() => setTab('details')} className="btn-secondary">← Back</button>
            <button onClick={saveQuestions} disabled={saving} className="btn-primary">
              {saving ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Save size={16} />}
              Save Questions
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
