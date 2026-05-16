# ExamPortal — Online CBT System

A full-featured Computer-Based Testing (CBT) platform with real-time monitoring, anti-cheating, and auto-grading.

## Features

- **Multi-role system**: Admin, Teacher, Student
- **Exam creation**: Title, duration, schedule, randomization
- **Question management**: MCQ with A/B/C/D options, difficulty levels, explanations
- **Timer system**: Accurate countdown, auto-submit on expiry
- **Auto-grading**: Instant score calculation with detailed breakdown
- **Anti-cheating**: Tab switch detection, fullscreen enforcement, copy/paste blocking, violation logging
- **Real-time monitoring**: Teachers see live student progress via Socket.IO
- **Analytics**: Score distribution, pass rates, per-question stats
- **Mobile responsive**: Works on phones and tablets

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + Vite + Tailwind CSS |
| Backend | Node.js + Express |
| Database | MySQL |
| Realtime | Socket.IO |
| Auth | JWT |

## Quick Start

### Prerequisites
- Node.js 18+
- MySQL 8+

### 1. Database Setup

```bash
mysql -u root -p < backend/src/config/schema.sql
```

### 2. Backend Setup

```bash
cd backend
cp .env.example .env
# Edit .env with your MySQL credentials
npm install
npm run dev
```

### 3. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

### 4. Open in browser

```
http://localhost:5173
```

## Demo Accounts

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@examportal.com | Admin@123 |
| Teacher | teacher@examportal.com | Admin@123 |
| Student | student@examportal.com | Admin@123 |

## Environment Variables

```env
PORT=5000
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=yourpassword
DB_NAME=exam_system
JWT_SECRET=your_super_secret_key
JWT_EXPIRES_IN=24h
CLIENT_URL=http://localhost:5173
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/login | Login |
| POST | /api/auth/register | Register |
| GET | /api/exams | List exams |
| POST | /api/exams | Create exam |
| GET | /api/questions/exam/:id | Get questions |
| POST | /api/questions/bulk | Bulk add questions |
| POST | /api/session/start | Start exam session |
| POST | /api/session/save-answer | Auto-save answer |
| POST | /api/session/submit | Submit exam |
| POST | /api/session/violation | Log violation |
| GET | /api/results/my | Student results |
| GET | /api/results/:examId/:studentId | Detailed result |
| GET | /api/exams/:id/analytics | Exam analytics |
| GET | /api/users | List users (admin) |

## Anti-Cheat Features

1. **Tab Switch Detection** — Logs every time student leaves the exam tab
2. **Fullscreen Enforcement** — Requests fullscreen on start, warns on exit
3. **Copy/Paste Blocking** — Prevents copying exam content
4. **Right-click Disabled** — Blocks context menu
5. **DevTools Blocking** — Blocks F12 and Ctrl+Shift+I
6. **Auto-submit on Violations** — After 5 violations, exam auto-submits
7. **Violation Logging** — All violations stored in DB and shown to teacher

## Project Structure

```
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   ├── database.js
│   │   │   └── schema.sql
│   │   ├── middleware/
│   │   │   ├── auth.js
│   │   │   └── rateLimiter.js
│   │   ├── routes/
│   │   │   ├── auth.js
│   │   │   ├── exams.js
│   │   │   ├── questions.js
│   │   │   ├── examSession.js
│   │   │   ├── results.js
│   │   │   ├── users.js
│   │   │   └── notifications.js
│   │   ├── socket/
│   │   │   └── socketHandler.js
│   │   └── server.js
│   ├── .env.example
│   └── package.json
│
└── frontend/
    ├── src/
    │   ├── components/
    │   │   ├── Layout.jsx
    │   │   ├── Timer.jsx
    │   │   ├── QuestionCard.jsx
    │   │   ├── QuestionPalette.jsx
    │   │   ├── Navigation.jsx
    │   │   └── Result.jsx
    │   ├── pages/
    │   │   ├── Login.jsx
    │   │   ├── Register.jsx
    │   │   ├── Dashboard.jsx
    │   │   ├── ExamList.jsx
    │   │   ├── ExamPage.jsx       ← Core exam taking
    │   │   ├── ExamEditor.jsx     ← Create/edit exams
    │   │   ├── TeacherExams.jsx
    │   │   ├── MonitorPage.jsx    ← Real-time monitoring
    │   │   ├── ResultPage.jsx
    │   │   ├── ResultsList.jsx
    │   │   ├── AdminPanel.jsx
    │   │   └── NotFound.jsx
    │   ├── context/
    │   │   └── AuthContext.jsx
    │   ├── utils/
    │   │   ├── api.js
    │   │   ├── socket.js
    │   │   └── helpers.js
    │   ├── App.jsx
    │   └── index.css
    └── package.json
```
