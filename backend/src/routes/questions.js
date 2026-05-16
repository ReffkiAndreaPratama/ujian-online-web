const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { pool } = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');

// GET /questions/exam/:examId
router.get('/exam/:examId', authenticate, authorize('teacher', 'admin'), async (req, res) => {
  try {
    const [questions] = await pool.query(
      'SELECT * FROM questions WHERE exam_id = ? ORDER BY order_index, id',
      [req.params.examId]
    );
    res.json({ success: true, questions });
  } catch (err) {
    console.error('Get questions error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// POST /questions — add question to exam
router.post('/', authenticate, authorize('teacher', 'admin'), [
  body('exam_id').isInt(),
  body('question_text').trim().isLength({ min: 5 }),
  body('option_a').trim().notEmpty(),
  body('option_b').trim().notEmpty(),
  body('correct_answer').isIn(['A', 'B', 'C', 'D']),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }

  const {
    exam_id, question_text, option_a, option_b, option_c, option_d,
    correct_answer, difficulty = 'medium', points = 1, explanation, order_index = 0
  } = req.body;

  try {
    // Verify exam ownership
    const [exams] = await pool.query('SELECT created_by FROM exams WHERE id = ?', [exam_id]);
    if (!exams.length) {
      return res.status(404).json({ success: false, message: 'Exam not found' });
    }
    if (req.user.role === 'teacher' && exams[0].created_by !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const [result] = await pool.query(
      `INSERT INTO questions (exam_id, question_text, option_a, option_b, option_c, option_d,
        correct_answer, difficulty, points, explanation, order_index)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [exam_id, question_text, option_a, option_b, option_c || null, option_d || null,
       correct_answer, difficulty, points, explanation, order_index]
    );

    // Update total_questions count
    await pool.query(
      'UPDATE exams SET total_questions = (SELECT COUNT(*) FROM questions WHERE exam_id = ?) WHERE id = ?',
      [exam_id, exam_id]
    );

    res.status(201).json({
      success: true,
      message: 'Question added successfully',
      questionId: result.insertId,
    });
  } catch (err) {
    console.error('Add question error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// POST /questions/bulk — bulk add questions
router.post('/bulk', authenticate, authorize('teacher', 'admin'), async (req, res) => {
  const { exam_id, questions } = req.body;

  if (!exam_id || !Array.isArray(questions) || !questions.length) {
    return res.status(400).json({ success: false, message: 'exam_id and questions array required' });
  }

  try {
    const [exams] = await pool.query('SELECT created_by FROM exams WHERE id = ?', [exam_id]);
    if (!exams.length) {
      return res.status(404).json({ success: false, message: 'Exam not found' });
    }

    const conn = await pool.getConnection();
    await conn.beginTransaction();

    try {
      for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        await conn.query(
          `INSERT INTO questions (exam_id, question_text, option_a, option_b, option_c, option_d,
            correct_answer, difficulty, points, explanation, order_index)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [exam_id, q.question_text, q.option_a, q.option_b, q.option_c || null, q.option_d || null,
           q.correct_answer, q.difficulty || 'medium', q.points || 1, q.explanation || null, i]
        );
      }

      await conn.query(
        'UPDATE exams SET total_questions = (SELECT COUNT(*) FROM questions WHERE exam_id = ?) WHERE id = ?',
        [exam_id, exam_id]
      );

      await conn.commit();
      conn.release();

      res.status(201).json({
        success: true,
        message: `${questions.length} questions added successfully`,
      });
    } catch (err) {
      await conn.rollback();
      conn.release();
      throw err;
    }
  } catch (err) {
    console.error('Bulk add questions error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// PUT /questions/:id
router.put('/:id', authenticate, authorize('teacher', 'admin'), async (req, res) => {
  try {
    const {
      question_text, option_a, option_b, option_c, option_d,
      correct_answer, difficulty, points, explanation, order_index
    } = req.body;

    await pool.query(
      `UPDATE questions SET question_text=?, option_a=?, option_b=?, option_c=?, option_d=?,
        correct_answer=?, difficulty=?, points=?, explanation=?, order_index=?
       WHERE id = ?`,
      [question_text, option_a, option_b, option_c || null, option_d || null,
       correct_answer, difficulty, points, explanation, order_index, req.params.id]
    );

    res.json({ success: true, message: 'Question updated successfully' });
  } catch (err) {
    console.error('Update question error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// DELETE /questions/:id
router.delete('/:id', authenticate, authorize('teacher', 'admin'), async (req, res) => {
  try {
    const [questions] = await pool.query(
      'SELECT q.*, e.created_by FROM questions q JOIN exams e ON q.exam_id = e.id WHERE q.id = ?',
      [req.params.id]
    );

    if (!questions.length) {
      return res.status(404).json({ success: false, message: 'Question not found' });
    }

    if (req.user.role === 'teacher' && questions[0].created_by !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const examId = questions[0].exam_id;
    await pool.query('DELETE FROM questions WHERE id = ?', [req.params.id]);

    await pool.query(
      'UPDATE exams SET total_questions = (SELECT COUNT(*) FROM questions WHERE exam_id = ?) WHERE id = ?',
      [examId, examId]
    );

    res.json({ success: true, message: 'Question deleted successfully' });
  } catch (err) {
    console.error('Delete question error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
