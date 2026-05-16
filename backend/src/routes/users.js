const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { pool } = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');

// GET /users — admin only
router.get('/', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { role, search } = req.query;
    let query = 'SELECT id, name, email, role, is_active, created_at FROM users WHERE 1=1';
    const params = [];

    if (role) {
      query += ' AND role = ?';
      params.push(role);
    }

    if (search) {
      query += ' AND (name LIKE ? OR email LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    query += ' ORDER BY created_at DESC';

    const [users] = await pool.query(query, params);
    res.json({ success: true, users });
  } catch (err) {
    console.error('Get users error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// POST /users — admin creates user
router.post('/', authenticate, authorize('admin'), async (req, res) => {
  const { name, email, password, role } = req.body;

  if (!name || !email || !password || !role) {
    return res.status(400).json({ success: false, message: 'All fields required' });
  }

  try {
    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length) {
      return res.status(409).json({ success: false, message: 'Email already exists' });
    }

    const hashed = await bcrypt.hash(password, 12);
    const [result] = await pool.query(
      'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
      [name, email, hashed, role]
    );

    res.status(201).json({
      success: true,
      message: 'User created successfully',
      userId: result.insertId,
    });
  } catch (err) {
    console.error('Create user error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// PUT /users/:id — admin updates user
router.put('/:id', authenticate, authorize('admin'), async (req, res) => {
  const { name, email, role, is_active, password } = req.body;

  try {
    let query = 'UPDATE users SET name=?, email=?, role=?, is_active=?';
    const params = [name, email, role, is_active];

    if (password) {
      const hashed = await bcrypt.hash(password, 12);
      query += ', password=?';
      params.push(hashed);
    }

    query += ' WHERE id=?';
    params.push(req.params.id);

    await pool.query(query, params);
    res.json({ success: true, message: 'User updated successfully' });
  } catch (err) {
    console.error('Update user error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// DELETE /users/:id
router.delete('/:id', authenticate, authorize('admin'), async (req, res) => {
  if (parseInt(req.params.id) === req.user.id) {
    return res.status(400).json({ success: false, message: 'Cannot delete yourself' });
  }

  try {
    await pool.query('DELETE FROM users WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'User deleted successfully' });
  } catch (err) {
    console.error('Delete user error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// GET /users/subjects
router.get('/subjects', authenticate, async (req, res) => {
  try {
    const [subjects] = await pool.query('SELECT * FROM subjects ORDER BY name');
    res.json({ success: true, subjects });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// GET /users/dashboard-stats — role-based stats
router.get('/dashboard-stats', authenticate, async (req, res) => {
  try {
    let stats = {};

    if (req.user.role === 'admin') {
      const [[userCount]] = await pool.query('SELECT COUNT(*) as count FROM users');
      const [[examCount]] = await pool.query('SELECT COUNT(*) as count FROM exams');
      const [[activeExams]] = await pool.query('SELECT COUNT(*) as count FROM exams WHERE status IN ("published","active") AND start_time <= NOW() AND end_time >= NOW()');
      const [[resultCount]] = await pool.query('SELECT COUNT(*) as count FROM results');
      const [[avgScore]] = await pool.query('SELECT AVG(score) as avg FROM results');
      stats = {
        totalUsers: userCount.count,
        totalExams: examCount.count,
        activeExams: activeExams.count,
        totalResults: resultCount.count,
        avgScore: avgScore.avg ? parseFloat(avgScore.avg).toFixed(1) : 0,
      };
    } else if (req.user.role === 'teacher') {
      const [[myExams]] = await pool.query('SELECT COUNT(*) as count FROM exams WHERE created_by = ?', [req.user.id]);
      const [[activeExams]] = await pool.query('SELECT COUNT(*) as count FROM exams WHERE created_by = ? AND status IN ("published","active") AND start_time <= NOW() AND end_time >= NOW()', [req.user.id]);
      const [[totalStudents]] = await pool.query('SELECT COUNT(DISTINCT student_id) as count FROM results r JOIN exams e ON r.exam_id = e.id WHERE e.created_by = ?', [req.user.id]);
      const [[avgScore]] = await pool.query('SELECT AVG(r.score) as avg FROM results r JOIN exams e ON r.exam_id = e.id WHERE e.created_by = ?', [req.user.id]);
      stats = {
        myExams: myExams.count,
        activeExams: activeExams.count,
        totalStudents: totalStudents.count,
        avgScore: avgScore.avg ? parseFloat(avgScore.avg).toFixed(1) : 0,
      };
    } else {
      const [[available]] = await pool.query('SELECT COUNT(*) as count FROM exams WHERE status IN ("published","active") AND start_time <= NOW() AND end_time >= NOW()');
      const [[completed]] = await pool.query('SELECT COUNT(*) as count FROM results WHERE student_id = ?', [req.user.id]);
      const [[avgScore]] = await pool.query('SELECT AVG(score) as avg FROM results WHERE student_id = ?', [req.user.id]);
      const [[passed]] = await pool.query('SELECT COUNT(*) as count FROM results WHERE student_id = ? AND passed = 1', [req.user.id]);
      stats = {
        availableExams: available.count,
        completedExams: completed.count,
        avgScore: avgScore.avg ? parseFloat(avgScore.avg).toFixed(1) : 0,
        passedExams: passed.count,
      };
    }

    res.json({ success: true, stats });
  } catch (err) {
    console.error('Dashboard stats error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
