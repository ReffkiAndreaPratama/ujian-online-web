#!/bin/bash
# ExamPortal Setup Script

echo "🎓 ExamPortal Setup"
echo "==================="

# Check Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js not found. Please install Node.js 18+"
    exit 1
fi

echo "✅ Node.js $(node -v)"

# Check MySQL
if ! command -v mysql &> /dev/null; then
    echo "⚠️  MySQL CLI not found. Make sure MySQL is running."
fi

# Setup backend
echo ""
echo "📦 Installing backend dependencies..."
cd backend
npm install

if [ ! -f .env ]; then
    cp .env.example .env
    echo "📝 Created backend/.env — please update with your MySQL credentials"
fi

# Setup frontend
echo ""
echo "📦 Installing frontend dependencies..."
cd ../frontend
npm install

echo ""
echo "✅ Setup complete!"
echo ""
echo "Next steps:"
echo "1. Edit backend/.env with your MySQL credentials"
echo "2. Run: mysql -u root -p < backend/src/config/schema.sql"
echo "3. Start backend: cd backend && npm run dev"
echo "4. Start frontend: cd frontend && npm run dev"
echo "5. Open: http://localhost:5173"
echo ""
echo "Demo accounts:"
echo "  Admin:   admin@examportal.com / Admin@123"
echo "  Teacher: teacher@examportal.com / Admin@123"
echo "  Student: student@examportal.com / Admin@123"
