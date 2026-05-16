const jwt = require('jsonwebtoken');
const { pool } = require('../config/database');

// Map: examId -> Set of teacher socket IDs monitoring it
const examMonitors = new Map();
// Map: sessionId -> student socket ID
const studentSessions = new Map();

function initSocket(io) {
  // Auth middleware for socket
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (!token) {
      return next(new Error('Authentication required'));
    }
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = decoded;
      next();
    } catch (err) {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`Socket connected: ${socket.id} (user: ${socket.user?.id}, role: ${socket.user?.role})`);

    // Teacher joins exam monitoring room
    socket.on('monitor:join', ({ examId }) => {
      if (socket.user.role !== 'teacher' && socket.user.role !== 'admin') return;
      const room = `exam:${examId}:monitors`;
      socket.join(room);

      if (!examMonitors.has(examId)) examMonitors.set(examId, new Set());
      examMonitors.get(examId).add(socket.id);

      console.log(`Teacher ${socket.user.id} monitoring exam ${examId}`);
    });

    socket.on('monitor:leave', ({ examId }) => {
      const room = `exam:${examId}:monitors`;
      socket.leave(room);
      if (examMonitors.has(examId)) {
        examMonitors.get(examId).delete(socket.id);
      }
    });

    // Student joins exam session
    socket.on('session:join', ({ sessionId, examId }) => {
      if (socket.user.role !== 'student') return;
      socket.join(`session:${sessionId}`);
      socket.join(`exam:${examId}:students`);
      studentSessions.set(sessionId, socket.id);

      // Notify monitors
      io.to(`exam:${examId}:monitors`).emit('student:joined', {
        studentId: socket.user.id,
        sessionId,
        timestamp: new Date(),
      });
    });

    // Student progress update
    socket.on('session:progress', async ({ sessionId, examId, answeredCount, totalQuestions }) => {
      if (socket.user.role !== 'student') return;

      io.to(`exam:${examId}:monitors`).emit('student:progress', {
        studentId: socket.user.id,
        sessionId,
        answeredCount,
        totalQuestions,
        progress: totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0,
        timestamp: new Date(),
      });
    });

    // Violation alert
    socket.on('session:violation', async ({ sessionId, examId, violationType, count }) => {
      if (socket.user.role !== 'student') return;

      try {
        const [users] = await pool.query('SELECT name FROM users WHERE id = ?', [socket.user.id]);
        const studentName = users[0]?.name || 'Unknown';

        io.to(`exam:${examId}:monitors`).emit('student:violation', {
          studentId: socket.user.id,
          studentName,
          sessionId,
          violationType,
          count,
          timestamp: new Date(),
        });
      } catch (err) {
        console.error('Socket violation error:', err);
      }
    });

    // Student submitted
    socket.on('session:submitted', ({ sessionId, examId }) => {
      io.to(`exam:${examId}:monitors`).emit('student:submitted', {
        studentId: socket.user.id,
        sessionId,
        timestamp: new Date(),
      });
      studentSessions.delete(sessionId);
    });

    // Teacher sends broadcast to exam students
    socket.on('exam:broadcast', ({ examId, message }) => {
      if (socket.user.role !== 'teacher' && socket.user.role !== 'admin') return;
      io.to(`exam:${examId}:students`).emit('exam:announcement', {
        message,
        from: 'Proctor',
        timestamp: new Date(),
      });
    });

    // Ping/pong for connection health
    socket.on('ping', () => {
      socket.emit('pong', { timestamp: new Date() });
    });

    socket.on('disconnect', () => {
      console.log(`Socket disconnected: ${socket.id}`);
      // Clean up monitors
      examMonitors.forEach((sockets, examId) => {
        sockets.delete(socket.id);
      });
    });
  });
}

module.exports = { initSocket };
