import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { getSocket } from '../utils/socket';
import { Users, AlertTriangle, CheckCircle2, Clock, ChevronLeft, Activity, Shield, Send, RefreshCw, BarChart2, Wifi } from 'lucide-react';
import { formatTime } from '../utils/helpers';
import toast from 'react-hot-toast';

export default function MonitorPage() {
  const { id: examId } = useParams();
  const navigate = useNavigate();
  const [exam, setExam]               = useState(null);
  const [sessions, setSessions]       = useState([]);
  const [results, setResults]         = useState([]);
  const [violations, setViolations]   = useState([]);
  const [analytics, setAnalytics]     = useState(null);
  const [loading, setLoading]         = useState(true);
  const [tab, setTab]                 = useState('live');
  const [broadcast, setBroadcast]     = useState('');
  const [connected, setConnected]     = useState(false);
  const refreshRef = useRef(null);

  const fetchData = async () => {
    try {
      const [eRes, sRes, rRes] = await Promise.all([
        api.get(`/exams/${examId}`),
        api.get(`/session/active/${examId}`),
        api.get(`/results/exam/${examId}`),
      ]);
      setExam(eRes.data.exam);
      setSessions(sRes.data.sessions || []);
      setResults(rRes.data.results || []);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    fetchData();
    api.get(`/exams/${examId}/analytics`).then(r => setAnalytics(r.data.analytics)).catch(() => {});
    refreshRef.current = setInterval(fetchData, 15000);

    const socket = getSocket();
    if (socket) {
      setConnected(socket.connected);
      socket.emit('monitor:join', { examId });

      socket.on('connect',    () => setConnected(true));
      socket.on('disconnect', () => setConnected(false));
      socket.on('student:joined',    fetchData);
      socket.on('student:submitted', () => { fetchData(); api.get(`/exams/${examId}/analytics`).then(r => setAnalytics(r.data.analytics)).catch(() => {}); });

      socket.on('student:progress', ({ sessionId, answeredCount, totalQuestions, progress }) => {
        setSessions(prev => prev.map(s =>
          s.id === sessionId ? { ...s, answered_count: answeredCount, total_questions: totalQuestions } : s
        ));
      });

      socket.on('student:violation', (data) => {
        setViolations(prev => [{ ...data, id: Date.now(), timestamp: new Date() }, ...prev.slice(0, 49)]);
        toast.error(`⚠️ ${data.studentName}: ${data.violationType?.replace('_', ' ')}`, { duration: 5000 });
      });
    }

    return () => {
      clearInterval(refreshRef.current);
      if (socket) {
        socket.emit('monitor:leave', { examId });
        socket.off('connect'); socket.off('disconnect');
        socket.off('student:joined'); socket.off('student:submitted');
        socket.off('student:progress'); socket.off('student:violation');
      }
    };
  }, [examId]);

  const sendBroadcast = () => {
    if (!broadcast.trim()) return;
    const socket = getSocket();
    if (socket) { socket.emit('exam:broadcast', { examId, message: broadcast }); toast.success('Message sent!'); setBroadcast(''); }
  };

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  const tabs = [
    { key: 'live',       label: `Live (${sessions.length})` },
    { key: 'results',    label: `Results (${results.length})` },
    { key: 'violations', label: `Violations (${violations.length})` },
    { key: 'analytics',  label: 'Analytics' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button onClick={() => navigate('/teacher/exams')}
          className="p-2.5 rounded-xl hover:bg-gray-100 text-gray-500 transition-colors">
          <ChevronLeft size={20} />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="page-title">Live Monitor</h1>
            <div className={`flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg ${
              connected ? 'bg-emerald-50 text-emerald-600' : 'bg-gray-100 text-gray-500'
            }`}>
              <Wifi size={11} />
              {connected ? 'Connected' : 'Offline'}
            </div>
          </div>
          <p className="page-subtitle">{exam?.title}</p>
        </div>
        <button onClick={fetchData}
          className="btn-secondary">
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { icon: Activity,      label: 'Active Now',  value: sessions.length, color: 'bg-emerald-50 text-emerald-600' },
          { icon: CheckCircle2,  label: 'Submitted',   value: results.length,  color: 'bg-blue-50 text-blue-600' },
          { icon: AlertTriangle, label: 'Violations',  value: violations.length, color: 'bg-amber-50 text-amber-600' },
          { icon: BarChart2,     label: 'Avg Score',   value: analytics?.stats?.avg_score ? `${parseFloat(analytics.stats.avg_score).toFixed(0)}%` : '—', color: 'bg-purple-50 text-purple-600' },
        ].map(({ icon: Icon, label, value, color }) => (
          <div key={label} className="card">
            <div className={`w-10 h-10 ${color} rounded-xl flex items-center justify-center mb-3`}>
              <Icon size={18} />
            </div>
            <p className="text-2xl font-black text-gray-900">{value}</p>
            <p className="text-xs text-gray-500 mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      {/* Broadcast */}
      <div className="card">
        <h3 className="font-bold text-gray-800 mb-3 flex items-center gap-2">
          <Send size={15} className="text-blue-500" /> Broadcast to Students
        </h3>
        <div className="flex gap-3">
          <input type="text" className="input flex-1"
            placeholder="Send a message to all active students..."
            value={broadcast} onChange={e => setBroadcast(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && sendBroadcast()} />
          <button onClick={sendBroadcast} className="btn-primary flex-shrink-0">
            <Send size={14} /> Send
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-2xl w-fit overflow-x-auto">
        {tabs.map(({ key, label }) => (
          <button key={key} onClick={() => setTab(key)}
            className={`px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition-all ${
              tab === key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}>
            {label}
          </button>
        ))}
      </div>

      {/* ── Live ── */}
      {tab === 'live' && (
        sessions.length === 0 ? (
          <div className="card text-center py-16">
            <div className="w-14 h-14 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
              <Users size={24} className="text-gray-300" />
            </div>
            <p className="text-gray-500 font-semibold">No active students</p>
            <p className="text-gray-400 text-sm mt-1">Students will appear here when they start the exam</p>
          </div>
        ) : (
          <div className="space-y-3">
            {sessions.map(s => {
              const progress = s.total_questions > 0 ? Math.round((s.answered_count / s.total_questions) * 100) : 0;
              return (
                <div key={s.id} className="card">
                  <div className="flex items-center gap-4">
                    <div className="w-11 h-11 bg-emerald-100 rounded-xl flex items-center justify-center flex-shrink-0">
                      <span className="text-emerald-700 font-black text-sm">
                        {s.student_name?.charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <p className="font-bold text-gray-900">{s.student_name}</p>
                        <div className="flex items-center gap-2">
                          {s.violation_count > 0 && (
                            <span className="badge badge-yellow">
                              <AlertTriangle size={10} /> {s.violation_count} violations
                            </span>
                          )}
                          <span className="text-xs text-gray-400 flex items-center gap-1">
                            <Clock size={11} /> {formatTime(s.elapsed_seconds || 0)}
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-gray-400 mt-0.5">{s.student_email}</p>
                      <div className="mt-2.5">
                        <div className="flex justify-between text-xs text-gray-500 mb-1">
                          <span>{s.answered_count}/{s.total_questions} answered</span>
                          <span className="font-bold">{progress}%</span>
                        </div>
                        <div className="progress-bar h-2">
                          <div className="progress-fill h-2 bg-blue-500" style={{ width: `${progress}%` }} />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* ── Results ── */}
      {tab === 'results' && (
        results.length === 0 ? (
          <div className="card text-center py-16">
            <CheckCircle2 size={40} className="mx-auto mb-3 text-gray-200" />
            <p className="text-gray-500 font-semibold">No submissions yet</p>
          </div>
        ) : (
          <div className="table-wrapper">
            <table className="w-full text-sm">
              <thead className="table-header">
                <tr>
                  <th className="table-th">Student</th>
                  <th className="table-th text-center">Score</th>
                  <th className="table-th text-center">Correct</th>
                  <th className="table-th text-center">Status</th>
                  <th className="table-th text-center">Violations</th>
                </tr>
              </thead>
              <tbody>
                {results.map(r => (
                  <tr key={r.id} className="table-row">
                    <td className="table-td">
                      <p className="font-semibold text-gray-900">{r.student_name}</p>
                      <p className="text-xs text-gray-400">{r.student_email}</p>
                    </td>
                    <td className="table-td text-center">
                      <span className={`text-lg font-black ${r.score >= 60 ? 'text-emerald-600' : 'text-red-500'}`}>
                        {parseFloat(r.score).toFixed(0)}%
                      </span>
                    </td>
                    <td className="table-td text-center text-gray-600">
                      {r.correct_answers}/{r.total_questions}
                    </td>
                    <td className="table-td text-center">
                      <span className={`badge ${r.passed ? 'badge-green' : 'badge-red'}`}>
                        {r.passed ? 'Passed' : 'Failed'}
                      </span>
                    </td>
                    <td className="table-td text-center">
                      {r.violation_count > 0
                        ? <span className="badge badge-yellow">{r.violation_count}</span>
                        : <span className="text-gray-300">—</span>
                      }
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {/* ── Violations ── */}
      {tab === 'violations' && (
        violations.length === 0 ? (
          <div className="card text-center py-16">
            <Shield size={40} className="mx-auto mb-3 text-gray-200" />
            <p className="text-gray-500 font-semibold">No violations detected</p>
            <p className="text-gray-400 text-sm mt-1">All students are behaving normally</p>
          </div>
        ) : (
          <div className="space-y-2">
            {violations.map(v => (
              <div key={v.id} className="card border-l-4 border-l-amber-400 py-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <AlertTriangle size={16} className="text-amber-500 flex-shrink-0" />
                    <div>
                      <p className="font-semibold text-gray-900 text-sm">{v.studentName}</p>
                      <p className="text-xs text-amber-600 capitalize font-medium">
                        {v.violationType?.replace('_', ' ')}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs text-gray-400">
                    {new Date(v.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* ── Analytics ── */}
      {tab === 'analytics' && analytics && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: 'Attempts',     value: analytics.stats?.total_attempts || 0 },
              { label: 'Pass Rate',    value: `${analytics.passRate}%` },
              { label: 'Avg Score',    value: analytics.stats?.avg_score ? `${parseFloat(analytics.stats.avg_score).toFixed(0)}%` : '—' },
              { label: 'Highest',      value: analytics.stats?.highest_score ? `${parseFloat(analytics.stats.highest_score).toFixed(0)}%` : '—' },
            ].map(({ label, value }) => (
              <div key={label} className="card text-center">
                <p className="text-2xl font-black text-gray-900">{value}</p>
                <p className="text-xs text-gray-500 mt-1">{label}</p>
              </div>
            ))}
          </div>

          {analytics.questionStats?.length > 0 && (
            <div className="card">
              <h3 className="font-bold text-gray-900 mb-5">Question Performance</h3>
              <div className="space-y-4">
                {analytics.questionStats.map((q, i) => {
                  const rate = q.total_answers > 0 ? Math.round((q.correct_count / q.total_answers) * 100) : 0;
                  return (
                    <div key={q.id}>
                      <div className="flex justify-between text-sm mb-1.5">
                        <span className="text-gray-600 truncate max-w-xs">
                          Q{i+1}: {q.question_text?.slice(0, 55)}{q.question_text?.length > 55 ? '…' : ''}
                        </span>
                        <span className={`font-bold ml-3 flex-shrink-0 ${rate >= 60 ? 'text-emerald-600' : rate >= 40 ? 'text-amber-600' : 'text-red-500'}`}>
                          {rate}%
                        </span>
                      </div>
                      <div className="progress-bar h-2">
                        <div className={`progress-fill h-2 ${rate >= 60 ? 'bg-emerald-500' : rate >= 40 ? 'bg-amber-400' : 'bg-red-400'}`}
                          style={{ width: `${rate}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
