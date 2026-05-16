const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');
const { submitLimiter } = require('../middleware/rateLimiter');
const { v4: uuidv4 } = require('uuid');

// Helper: shuffle array
function shuffleArray(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// POST /session/start — start exam
router.post('/start', authenticate, authorize('student'), async (req, res) => {
  const { exam_id } = req.body;

  if (!exam_id) {
    return res.status(400).json({ success: false, message: 'exam_id is required' });
  }

  try {
    // Get exam
    const [exams] = await pool.query('SELECT * FROM exams WHERE id = ?', [exam_id]);
    if (!exams.length) {
      return res.status(404).json({ success: false, message: 'Exam not found' });
    }

    const exam = exams[0];
    const now = new Date();
    const startTime = new Date(exam.start_time);
    const endTime = new Date(exam.end_time);

    if (exam.status === 'draft') {
      return res.status(403).json({ success: false, message: 'Exam is not published yet' });
    }

    if (now < startTime) {
      return res.status(403).json({ success: false, message: 'Exam has not started yet' });
    }

    if (now > endTime) {
      return res.status(403).json({ success: false, message: 'Exam has expired' });
    }

    // Check existing session
    const [existingSessions] = await pool.query(
      'SELECT * FROM exam_sessions WHERE student_id = ? AND exam_id = ?',
      [req.user.id, exam_id]
    );

    if (existingSessions.length) {
      const session = existingSessions[0];

      if (session.status === 'submitted') {
        return res.status(403).json({ success: false, message: 'You have already submitted this exam' });
      }

      if (session.status === 'violated') {
        return res.status(403).json({ success: false, message: 'Your exam session was terminated due to violations' });
      }

      // Resume active session
      const [answers] = await pool.query(
        'SELECT question_id, selected_answer, is_marked_review FROM student_answers WHERE session_id = ?',
        [session.id]
      );

      // Get questions (in original order for this session)
      const [questions] = await pool.query(
        'SELECT id, question_text, option_a, option_b, option_c, option_d, order_index FROM questions WHERE exam_id = ? ORDER BY order_index, id',
        [exam_id]
      );

      // Calculate remaining time
      const elapsed = Math.floor((now - new Date(session.started_at)) / 1000);
      const totalSeconds = exam.duration * 60;
      const timeRemaining = Math.max(0, totalSeconds - elapsed);

      if (timeRemaining <= 0) {
        // Auto-submit expired session
        await autoSubmitSession(session.id, req.user.id, exam_id);
        return res.status(403).json({ success: false, message: 'Your exam time has expired' });
      }

      return res.json({
        success: true,
        resumed: true,
        session: {
          id: session.id,
          token: session.session_token,
          timeRemaining,
          startedAt: session.started_at,
        },
        exam: {
          id: exam.id,
          title: exam.title,
          duration: exam.duration,
          allow_review: exam.allow_review,
        },
        questions,
        savedAnswers: answers,
      });
    }

    // Create new session
    const sessionToken = uuidv4();
    const [sessionResult] = await pool.query(
      `INSERT INTO exam_sessions (student_id, exam_id, session_token, ip_address, user_agent)
       VALUES (?, ?, ?, ?, ?)`,
      [req.user.id, exam_id, sessionToken,
       req.ip || req.connection.remoteAddress,
       req.headers['user-agent']]
    );

    const sessionId = sessionResult.insertId;

    // Get and optionally shuffle questions
    let [questions] = await pool.query(
      'SELECT id, question_text, option_a, option_b, option_c, option_d, order_index FROM questions WHERE exam_id = ? ORDER BY order_index, id',
      [exam_id]
    );

    if (exam.randomize_questions) {
      questions = shuffleArray(questions);
    }

    // Optionally shuffle options
    if (exam.randomize_options) {
      questions = questions.map(q => {
        const options = [
          { key: 'A', value: q.option_a },
          { key: 'B', value: q.option_b },
          ...(q.option_c ? [{ key: 'C', value: q.option_c }] : []),
          ...(q.option_d ? [{ key: 'D', value: q.option_d }] : []),
        ];
        const shuffled = shuffleArray(options);
        return {
          ...q,
          option_a: shuffled[0]?.value,
          option_b: shuffled[1]?.value,
          option_c: shuffled[2]?.value || null,
          option_d: shuffled[3]?.value || null,
          _optionMap: shuffled.map((o, i) => ({ display: ['A','B','C','D'][i], original: o.key })),
        };
      });
    }

    // Pre-create answer rows
    if (questions.length > 0) {
      const answerValues = questions.map(q => [sessionId, req.user.id, exam_id, q.id]);
      await pool.query(
        'INSERT IGNORE INTO student_answers (session_id, student_id, exam_id, question_id) VALUES ?',
        [answerValues]
      );
    }

    res.json({
      success: true,
      resumed: false,
      session: {
        id: sessionId,
        token: sessionToken,
        timeRemaining: exam.duration * 60,
        startedAt: new Date(),
      },
      exam: {
        id: exam.id,
        title: exam.title,
        duration: exam.duration,
        allow_review: exam.allow_review,
      },
      questions,
      savedAnswers: [],
    });
  } catch (err) {
    console.error('Start exam error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// POST /session/save-answer — auto-save single answer
router.post('/save-answer', authenticate, authorize('student'), async (req, res) => {
  const { session_id, question_id, selected_answer } = req.body;

  if (!session_id || !question_id) {
    return res.status(400).json({ success: false, message: 'session_id and question_id required' });
  }

  try {
    // Verify session belongs to student and is active
    const [sessions] = await pool.query(
      'SELECT * FROM exam_sessions WHERE id = ? AND student_id = ? AND status = "active"',
      [session_id, req.user.id]
    );

    if (!sessions.length) {
      return res.status(403).json({ success: false, message: 'Invalid or expired session' });
    }

    const session = sessions[0];

    // Check time hasn't expired
    const now = new Date();
    const [exams] = await pool.query('SELECT duration, end_time FROM exams WHERE id = ?', [session.exam_id]);
    const exam = exams[0];
    const elapsed = Math.floor((now - new Date(session.started_at)) / 1000);
    const totalSeconds = exam.duration * 60;

    if (elapsed > totalSeconds || now > new Date(exam.end_time)) {
      await autoSubmitSession(session_id, req.user.id, session.exam_id);
      return res.status(403).json({ success: false, message: 'Exam time expired' });
    }

    await pool.query(
      `UPDATE student_answers SET selected_answer = ?, answered_at = NOW()
       WHERE session_id = ? AND question_id = ?`,
      [selected_answer || null, session_id, question_id]
    );

    res.json({ success: true, message: 'Answer saved' });
  } catch (err) {
    console.error('Save answer error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// POST /session/mark-review
router.post('/mark-review', authenticate, authorize('student'), async (req, res) => {
  const { session_id, question_id, marked } = req.body;

  try {
    await pool.query(
      'UPDATE student_answers SET is_marked_review = ? WHERE session_id = ? AND question_id = ?',
      [marked ? 1 : 0, session_id, question_id]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// POST /session/submit — submit exam
router.post('/submit', authenticate, authorize('student'), submitLimiter, async (req, res) => {
  const { session_id } = req.body;

  if (!session_id) {
    return res.status(400).json({ success: false, message: 'session_id required' });
  }

  try {
    const [sessions] = await pool.query(
      'SELECT * FROM exam_sessions WHERE id = ? AND student_id = ?',
      [session_id, req.user.id]
    );

    if (!sessions.length) {
      return res.status(404).json({ success: false, message: 'Session not found' });
    }

    const session = sessions[0];

    if (session.status === 'submitted') {
      return res.status(400).json({ success: false, message: 'Exam already submitted' });
    }

    const result = await gradeExam(session_id, req.user.id, session.exam_id, session.started_at);

    res.json({
      success: true,
      message: 'Exam submitted successfully',
      result,
    });
  } catch (err) {
    console.error('Submit exam error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// POST /session/violation — log cheating violation
router.post('/violation', authenticate, authorize('student'), async (req, res) => {
  const { session_id, violation_type, description } = req.body;

  try {
    const [sessions] = await pool.query(
      'SELECT * FROM exam_sessions WHERE id = ? AND student_id = ? AND status = "active"',
      [session_id, req.user.id]
    );

    if (!sessions.length) {
      return res.status(404).json({ success: false, message: 'Session not found' });
    }

    const session = sessions[0];

    await pool.query(
      'INSERT INTO cheating_logs (session_id, student_id, exam_id, violation_type, description) VALUES (?, ?, ?, ?, ?)',
      [session_id, req.user.id, session.exam_id, violation_type, description]
    );

    // Increment violation count
    await pool.query(
      'UPDATE exam_sessions SET violation_count = violation_count + 1, tab_switches = tab_switches + ? WHERE id = ?',
      [violation_type === 'tab_switch' ? 1 : 0, session_id]
    );

    const [updated] = await pool.query('SELECT violation_count FROM exam_sessions WHERE id = ?', [session_id]);
    const violationCount = updated[0].violation_count;

    res.json({ success: true, violationCount });
  } catch (err) {
    console.error('Log violation error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// GET /session/active — teacher: get active sessions for an exam
router.get('/active/:examId', authenticate, authorize('teacher', 'admin'), async (req, res) => {
  try {
    const [sessions] = await pool.query(`
      SELECT es.*, u.name as student_name, u.email as student_email,
        (SELECT COUNT(*) FROM student_answers WHERE session_id = es.id AND selected_answer IS NOT NULL) as answered_count,
        (SELECT COUNT(*) FROM student_answers WHERE session_id = es.id) as total_questions,
        TIMESTAMPDIFF(SECOND, es.started_at, NOW()) as elapsed_seconds
      FROM exam_sessions es
      JOIN users u ON es.student_id = u.id
      WHERE es.exam_id = ? AND es.status = 'active'
      ORDER BY es.started_at DESC
    `, [req.params.examId]);

    res.json({ success: true, sessions });
  } catch (err) {
    console.error('Get active sessions error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Grading function
async function gradeExam(sessionId, studentId, examId, startedAt) {
  const conn = await pool.getConnection();
  await conn.beginTransaction();

  try {
    // Get all questions with correct answers
    const [questions] = await conn.query(
      'SELECT id, correct_answer, points FROM questions WHERE exam_id = ?',
      [examId]
    );

    // Get student answers
    const [answers] = await conn.query(
      'SELECT question_id, selected_answer FROM student_answers WHERE session_id = ?',
      [sessionId]
    );

    const answerMap = {};
    answers.forEach(a => { answerMap[a.question_id] = a.selected_answer; });

    let correctCount = 0;
    let wrongCount = 0;
    let unanswered = 0;
    let earnedPoints = 0;
    let totalPoints = 0;

    questions.forEach(q => {
      totalPoints += parseFloat(q.points);
      const studentAnswer = answerMap[q.id];
      if (!studentAnswer) {
        unanswered++;
      } else if (studentAnswer === q.correct_answer) {
        correctCount++;
        earnedPoints += parseFloat(q.points);
      } else {
        wrongCount++;
      }
    });

    const totalQuestions = questions.length;
    const score = totalQuestions > 0 ? (correctCount / totalQuestions) * 100 : 0;

    // Get passing score
    const [exams] = await conn.query('SELECT passing_score FROM exams WHERE id = ?', [examId]);
    const passed = score >= parseFloat(exams[0].passing_score);

    const timeTaken = Math.floor((new Date() - new Date(startedAt)) / 1000);

    // Update session
    await conn.query(
      'UPDATE exam_sessions SET status = "submitted", submitted_at = NOW() WHERE id = ?',
      [sessionId]
    );

    // Insert or update result
    await conn.query(
      `INSERT INTO results (student_id, exam_id, session_id, total_questions, correct_answers,
        wrong_answers, unanswered, score, total_points, earned_points, passed, time_taken)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
        correct_answers = VALUES(correct_answers), wrong_answers = VALUES(wrong_answers),
        unanswered = VALUES(unanswered), score = VALUES(score), passed = VALUES(passed),
        time_taken = VALUES(time_taken)`,
      [studentId, examId, sessionId, totalQuestions, correctCount, wrongCount,
       unanswered, score.toFixed(2), totalPoints, earnedPoints, passed, timeTaken]
    );

    await conn.commit();
    conn.release();

    return {
      totalQuestions,
      correctAnswers: correctCount,
      wrongAnswers: wrongCount,
      unanswered,
      score: parseFloat(score.toFixed(2)),
      passed,
      timeTaken,
    };
  } catch (err) {
    await conn.rollback();
    conn.release();
    throw err;
  }
}

async function autoSubmitSession(sessionId, studentId, examId) {
  try {
    const [sessions] = await pool.query(
      'SELECT started_at FROM exam_sessions WHERE id = ?',
      [sessionId]
    );
    if (sessions.length) {
      await gradeExam(sessionId, studentId, examId, sessions[0].started_at);
    }
  } catch (err) {
    console.error('Auto-submit error:', err);
  }
}

module.exports = router;
