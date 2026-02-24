import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";

const db = new Database("kpi_system.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    password TEXT,
    full_name TEXT,
    role TEXT, -- 'LECTURER', 'DEPT_HEAD', 'FACULTY_ADMIN'
    department TEXT
  );

  CREATE TABLE IF NOT EXISTS kpi_categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    icon TEXT,
    color TEXT,
    group_type TEXT -- 'TEACHING', 'RESEARCH', 'OTHERS'
  );

  CREATE TABLE IF NOT EXISTS kpi_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lecturer_id INTEGER,
    title TEXT,
    category_id INTEGER,
    description TEXT,
    evidence_url TEXT,
    status TEXT DEFAULT 'PENDING', -- 'PENDING', 'DEPT_APPROVED', 'FACULTY_APPROVED', 'REJECTED'
    score REAL DEFAULT 0,
    period_type TEXT, -- 'WEEK', 'MONTH', 'YEAR'
    period_value TEXT, -- e.g., '2024-W12', '2024-03'
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(lecturer_id) REFERENCES users(id),
    FOREIGN KEY(category_id) REFERENCES kpi_categories(id)
  );

  CREATE TABLE IF NOT EXISTS approvals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    record_id INTEGER,
    approver_id INTEGER,
    level TEXT, -- 'DEPT', 'FACULTY'
    status TEXT,
    comment TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(record_id) REFERENCES kpi_records(id),
    FOREIGN KEY(approver_id) REFERENCES users(id)
  );
`);

// Seed initial data if empty
const userCount = db.prepare("SELECT COUNT(*) as count FROM users").get() as { count: number };
if (userCount.count === 0) {
  db.prepare("INSERT INTO users (username, full_name, role, department) VALUES (?, ?, ?, ?)").run('giangvien1', 'Nguyễn Văn A', 'LECTURER', 'Công nghệ phần mềm');
  db.prepare("INSERT INTO users (username, full_name, role, department) VALUES (?, ?, ?, ?)").run('truongbomon', 'Trần Thị B', 'DEPT_HEAD', 'Công nghệ phần mềm');
  db.prepare("INSERT INTO users (username, full_name, role, department) VALUES (?, ?, ?, ?)").run('canbokhoa', 'Lê Văn C', 'FACULTY_ADMIN', 'Khoa CNTT');

  const categories = [
    ['Giảng dạy', 'BookOpen', '#3b82f6', 'TEACHING'],
    ['Nghiên cứu khoa học', 'FlaskConical', '#10b981', 'RESEARCH'],
    ['Chính trị tư tưởng', 'ShieldCheck', '#f59e0b', 'OTHERS'],
    ['Phẩm chất đạo đức', 'Heart', '#ec4899', 'OTHERS'],
    ['Chấp hành kỷ luật', 'Gavel', '#6366f1', 'OTHERS'],
    ['Nền nếp, lịch sinh hoạt', 'Calendar', '#8b5cf6', 'OTHERS']
  ];
  const insertCat = db.prepare("INSERT INTO kpi_categories (name, icon, color, group_type) VALUES (?, ?, ?, ?)");
  categories.forEach(cat => insertCat.run(...cat));
}

const app = express();
app.use(express.json());

// API Routes
app.get("/api/me", (req, res) => {
  // Mock auth for demo
  const user = db.prepare("SELECT * FROM users LIMIT 1").get();
  res.json(user);
});

app.get("/api/users", (req, res) => {
  const users = db.prepare("SELECT id, full_name, role, department FROM users").all();
  res.json(users);
});

app.post("/api/login-as", (req, res) => {
    const { id } = req.body;
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
    res.json(user);
});

app.get("/api/categories", (req, res) => {
  const categories = db.prepare("SELECT * FROM kpi_categories").all();
  res.json(categories);
});

app.get("/api/records", (req, res) => {
  const { lecturer_id, role, department } = req.query;
  let query = `
    SELECT r.*, u.full_name as lecturer_name, c.name as category_name, c.color as category_color, c.icon as category_icon
    FROM kpi_records r
    JOIN users u ON r.lecturer_id = u.id
    JOIN kpi_categories c ON r.category_id = c.id
  `;
  const params: any[] = [];

  if (role === 'LECTURER') {
    query += " WHERE r.lecturer_id = ?";
    params.push(lecturer_id);
  } else if (role === 'DEPT_HEAD') {
    query += " WHERE u.department = ?";
    params.push(department);
  }

  query += " ORDER BY r.created_at DESC";
  const records = db.prepare(query).all(...params);
  res.json(records);
});

app.post("/api/records", (req, res) => {
  const { lecturer_id, title, category_id, description, evidence_url, period_type, period_value, score } = req.body;
  const info = db.prepare(`
    INSERT INTO kpi_records (lecturer_id, title, category_id, description, evidence_url, period_type, period_value, score)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(lecturer_id, title, category_id, description, evidence_url, period_type, period_value, score);
  res.json({ id: info.lastInsertRowid });
});

app.post("/api/approve", (req, res) => {
  const { record_id, approver_id, level, status, comment } = req.body;
  
  db.transaction(() => {
    db.prepare("INSERT INTO approvals (record_id, approver_id, level, status, comment) VALUES (?, ?, ?, ?, ?)").run(record_id, approver_id, level, status, comment);
    
    let nextStatus = status === 'APPROVED' ? (level === 'DEPT' ? 'DEPT_APPROVED' : 'FACULTY_APPROVED') : 'REJECTED';
    db.prepare("UPDATE kpi_records SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(nextStatus, record_id);
  })();
  
  res.json({ success: true });
});

app.get("/api/stats", (req, res) => {
    const total = db.prepare("SELECT COUNT(*) as count FROM kpi_records").get() as any;
    const pending = db.prepare("SELECT COUNT(*) as count FROM kpi_records WHERE status = 'PENDING'").get() as any;
    const approved = db.prepare("SELECT COUNT(*) as count FROM kpi_records WHERE status = 'FACULTY_APPROVED'").get() as any;
    const rejected = db.prepare("SELECT COUNT(*) as count FROM kpi_records WHERE status = 'REJECTED'").get() as any;
    
    const byCategory = db.prepare(`
        SELECT c.name, COUNT(r.id) as value
        FROM kpi_categories c
        LEFT JOIN kpi_records r ON c.id = r.category_id
        GROUP BY c.id
    `).all();

    res.json({
        summary: {
            total: total.count,
            pending: pending.count,
            approved: approved.count,
            rejected: rejected.count
        },
        byCategory
    });
});

async function startServer() {
  const PORT = 3000;

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
