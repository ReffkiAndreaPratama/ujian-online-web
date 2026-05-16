const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');

// GET /results/my — student's own results
router.get('/my', authenticate, authorize('student'), async (req, res) => {
  try {
    const [results] = await pool.query(`
      SELECT r.*, e.title as exam_title, e.duration, e.passing_score,
        s.name as subject_name
      FROM results r
      JOIN exams e ON r.exam_id = e.id
      LEFT JOIN subjects s ON e.subject_id = s.id
      WHERE r.student_id = ?
      ORDER BY r.submitted_at DESC
    `, [req.user.id]);

    res.json({ success: true, results });
  } catch (err) {
    console.error('Get my results error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// GET /results/:examId/:studentId — detailed result with answer breakdown
router.get('/:examId/:studentId', authenticate, async (req, res) => {
  const { examId, studentId } = req.params;

  // Students can only see their own results
  if (req.user.role === 'student' && req.user.id !== parseInt(studentId)) {
    return res.status(403).json({ success: false, message: 'Access denied' });
  }

  try {
    const [results] = await pool.query(`
      SELECT r.*, e.title as exam_title, e.duration, e.passing_score, e.allow_review,
        u.name as student_name, u.email as student_email,
        s.name as subject_name
      FROM results r
      JOIN exams e ON r.exam_id = e.id
      JOIN users u ON r.student_id = u.id
      LEFT JOIN subjects s ON e.subject_id = s.id
      WHERE r.exam_id = ? AND r.student_id = ?
    `, [examId, studentId]);

    if (!results.length) {
      return res.status(404).json({ success: false, message: 'Result not found' });
    }

    const result = results[0];

    // Get detailed answer breakdown (only if review is allowed or teacher/admin)
    if (result.allow_review || req.user.role !== 'student') {
      const [breakdown] = await pool.query(`
        SELECT q.id, q.question_text, q.option_a, q.option_b, q.option_c, q.option_d,
          q.correct_answer, q.explanation, q.difficulty, q.points,
          sa.selected_answer, sa.is_marked_review,
          CASE WHEN sa.selected_answer = q.correct_answer THEN 1 ELSE 0 END as is_correct
        FROM questions q
        LEFT JOIN student_answers sa ON sa.question_id = q.id AND sa.student_id = ?
        WHERE q.exam_id = ?
        ORDER BY q.order_index, q.id
      `, [studentId, examId]);

      result.breakdown = breakdown;
    }

    // Get violation info
    const [violations] = await pool.query(`
      SELECT violation_type, COUNT(*) as count
      FROM cheating_logs
      WHERE student_id = ? AND exam_id = ?
      GROUP BY violation_type
    `, [studentId, examId]);

    result.violations = violations;

    res.json({ success: true, result });
  } catch (err) {
    console.error('Get result error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// GET /results/exam/:examId — all results for an exam (teacher/admin)
router.get('/exam/:examId', authenticate, authorize('teacher', 'admin'), async (req, res) => {
  try {
    const [results] = await pool.query(`
      SELECT r.*, u.name as student_name, u.email as student_email,
        es.tab_switches, es.violation_count
      FROM results r
      JOIN users u ON r.student_id = u.id
      LEFT JOIN exam_sessions es ON es.id = r.session_id
      WHERE r.exam_id = ?
      ORDER BY r.score DESC
    `, [req.params.examId]);

    res.json({ success: true, results });
  } catch (err) {
    console.error('Get exam results error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
