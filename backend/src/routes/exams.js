const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { pool } = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');

// GET /exams — list exams based on role
router.get('/', authenticate, async (req, res) => {
  try {
    let query, params;

    if (req.user.role === 'student') {
      // Students see published/active exams
      query = `
        SELECT e.*, u.name as creator_name, s.name as subject_name,
          (SELECT COUNT(*) FROM questions WHERE exam_id = e.id) as question_count,
          es.status as session_status,
          r.score as my_score
        FROM exams e
        LEFT JOIN users u ON e.created_by = u.id
        LEFT JOIN subjects s ON e.subject_id = s.id
        LEFT JOIN exam_sessions es ON es.exam_id = e.id AND es.student_id = ?
        LEFT JOIN results r ON r.exam_id = e.id AND r.student_id = ?
        WHERE e.status IN ('published', 'active', 'expired')
        ORDER BY e.start_time DESC
      `;
      params = [req.user.id, req.user.id];
    } else if (req.user.role === 'teacher') {
      query = `
        SELECT e.*, u.name as creator_name, s.name as subject_name,
          (SELECT COUNT(*) FROM questions WHERE exam_id = e.id) as question_count,
          (SELECT COUNT(*) FROM exam_sessions WHERE exam_id = e.id AND status = 'active') as active_students,
          (SELECT COUNT(*) FROM results WHERE exam_id = e.id) as completed_count
        FROM exams e
        LEFT JOIN users u ON e.created_by = u.id
        LEFT JOIN subjects s ON e.subject_id = s.id
        WHERE e.created_by = ?
        ORDER BY e.created_at DESC
      `;
      params = [req.user.id];
    } else {
      // Admin sees all
      query = `
        SELECT e.*, u.name as creator_name, s.name as subject_name,
          (SELECT COUNT(*) FROM questions WHERE exam_id = e.id) as question_count,
          (SELECT COUNT(*) FROM exam_sessions WHERE exam_id = e.id AND status = 'active') as active_students,
          (SELECT COUNT(*) FROM results WHERE exam_id = e.id) as completed_count
        FROM exams e
        LEFT JOIN users u ON e.created_by = u.id
        LEFT JOIN subjects s ON e.subject_id = s.id
        ORDER BY e.created_at DESC
      `;
      params = [];
    }

    const [exams] = await pool.query(query, params);
    res.json({ success: true, exams });
  } catch (err) {
    console.error('Get exams error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// GET /exams/:id — get single exam details
router.get('/:id', authenticate, async (req, res) => {
  try {
    const [exams] = await pool.query(
      `SELECT e.*, u.name as creator_name, s.name as subject_name
       FROM exams e
       LEFT JOIN users u ON e.created_by = u.id
       LEFT JOIN subjects s ON e.subject_id = s.id
       WHERE e.id = ?`,
      [req.params.id]
    );

    if (!exams.length) {
      return res.status(404).json({ success: false, message: 'Exam not found' });
    }

    const exam = exams[0];

    // Teachers/admins can see questions
    if (req.user.role !== 'student') {
      const [questions] = await pool.query(
        'SELECT * FROM questions WHERE exam_id = ? ORDER BY order_index, id',
        [req.params.id]
      );
      exam.questions = questions;
    }

    res.json({ success: true, exam });
  } catch (err) {
    console.error('Get exam error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// POST /exams — create exam (teacher/admin)
router.post('/', authenticate, authorize('teacher', 'admin'), [
  body('title').trim().isLength({ min: 3, max: 255 }),
  body('duration').isInt({ min: 1, max: 480 }),
  body('start_time').isISO8601(),
  body('end_time').isISO8601(),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }

  const {
    title, description, subject_id, duration, start_time, end_time,
    passing_score = 60, randomize_questions = true, randomize_options = true,
    allow_review = true, max_attempts = 1
  } = req.body;

  try {
    const [result] = await pool.query(
      `INSERT INTO exams (title, description, subject_id, created_by, duration, start_time, end_time,
        passing_score, randomize_questions, randomize_options, allow_review, max_attempts, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft')`,
      [title, description, subject_id, req.user.id, duration, start_time, end_time,
       passing_score, randomize_questions, randomize_options, allow_review, max_attempts]
    );

    res.status(201).json({
      success: true,
      message: 'Exam created successfully',
      examId: result.insertId,
    });
  } catch (err) {
    console.error('Create exam error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// PUT /exams/:id — update exam
router.put('/:id', authenticate, authorize('teacher', 'admin'), async (req, res) => {
  try {
    const [exams] = await pool.query('SELECT * FROM exams WHERE id = ?', [req.params.id]);
    if (!exams.length) {
      return res.status(404).json({ success: false, message: 'Exam not found' });
    }

    if (req.user.role === 'teacher' && exams[0].created_by !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const {
      title, description, subject_id, duration, start_time, end_time,
      passing_score, randomize_questions, randomize_options, allow_review, max_attempts, status
    } = req.body;

    await pool.query(
      `UPDATE exams SET title=?, description=?, subject_id=?, duration=?, start_time=?, end_time=?,
        passing_score=?, randomize_questions=?, randomize_options=?, allow_review=?, max_attempts=?, status=?
       WHERE id = ?`,
      [title, description, subject_id, duration, start_time, end_time,
       passing_score, randomize_questions, randomize_options, allow_review, max_attempts, status,
       req.params.id]
    );

    res.json({ success: true, message: 'Exam updated successfully' });
  } catch (err) {
    console.error('Update exam error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// DELETE /exams/:id
router.delete('/:id', authenticate, authorize('teacher', 'admin'), async (req, res) => {
  try {
    const [exams] = await pool.query('SELECT * FROM exams WHERE id = ?', [req.params.id]);
    if (!exams.length) {
      return res.status(404).json({ success: false, message: 'Exam not found' });
    }

    if (req.user.role === 'teacher' && exams[0].created_by !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    await pool.query('DELETE FROM exams WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Exam deleted successfully' });
  } catch (err) {
    console.error('Delete exam error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// GET /exams/:id/analytics
router.get('/:id/analytics', authenticate, authorize('teacher', 'admin'), async (req, res) => {
  try {
    const examId = req.params.id;

    const [exam] = await pool.query('SELECT * FROM exams WHERE id = ?', [examId]);
    if (!exam.length) return res.status(404).json({ success: false, message: 'Exam not found' });

    const [stats] = await pool.query(`
      SELECT 
        COUNT(*) as total_attempts,
        AVG(score) as avg_score,
        MAX(score) as highest_score,
        MIN(score) as lowest_score,
        SUM(CASE WHEN passed = 1 THEN 1 ELSE 0 END) as passed_count,
        SUM(CASE WHEN passed = 0 THEN 1 ELSE 0 END) as failed_count,
        AVG(time_taken) as avg_time_taken
      FROM results WHERE exam_id = ?
    `, [examId]);

    const [scoreDistribution] = await pool.query(`
      SELECT 
        CASE 
          WHEN score >= 90 THEN '90-100'
          WHEN score >= 80 THEN '80-89'
          WHEN score >= 70 THEN '70-79'
          WHEN score >= 60 THEN '60-69'
          WHEN score >= 50 THEN '50-59'
          ELSE 'Below 50'
        END as range_label,
        COUNT(*) as count
      FROM results WHERE exam_id = ?
      GROUP BY range_label
      ORDER BY range_label DESC
    `, [examId]);

    const [questionStats] = await pool.query(`
      SELECT q.id, q.question_text, q.correct_answer, q.difficulty,
        COUNT(sa.id) as total_answers,
        SUM(CASE WHEN sa.selected_answer = q.correct_answer THEN 1 ELSE 0 END) as correct_count,
        SUM(CASE WHEN sa.selected_answer != q.correct_answer AND sa.selected_answer IS NOT NULL THEN 1 ELSE 0 END) as wrong_count,
        SUM(CASE WHEN sa.selected_answer IS NULL THEN 1 ELSE 0 END) as unanswered_count
      FROM questions q
      LEFT JOIN student_answers sa ON sa.question_id = q.id
      WHERE q.exam_id = ?
      GROUP BY q.id
    `, [examId]);

    const [recentResults] = await pool.query(`
      SELECT r.*, u.name as student_name, u.email as student_email
      FROM results r
      JOIN users u ON r.student_id = u.id
      WHERE r.exam_id = ?
      ORDER BY r.submitted_at DESC
      LIMIT 20
    `, [examId]);

    res.json({
      success: true,
      analytics: {
        exam: exam[0],
        stats: stats[0],
        scoreDistribution,
        questionStats,
        recentResults,
        passRate: stats[0].total_attempts > 0
          ? ((stats[0].passed_count / stats[0].total_attempts) * 100).toFixed(1)
          : 0,
      }
    });
  } catch (err) {
    console.error('Analytics error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
