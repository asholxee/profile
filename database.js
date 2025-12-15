const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'users.db');
const db = new sqlite3.Database(dbPath);

function initializeDatabase() {
    db.serialize(() => {
        // 1. Create table with new schema (if not exists)
        db.run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        photo TEXT DEFAULT '/uploads/default-avatar.png',
        role TEXT DEFAULT 'ROLE_1',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

        // 2. Attempt to add 'role' column if it doesn't exist (Migration for existing DB)
        db.run("ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'ROLE_1'", (err) => {
            if (err && !err.message.includes('duplicate column name')) {
                // Ignore "duplicate column" error, log others
                console.log('Note: Column role might already exist or error:', err.message);
            }
        });

        // 3. Seed Users
        const usersToSeed = [
            { name: 'User Role 1', email: 'user1@example.com', role: 'ROLE_1' },
            { name: 'User Role 2', email: 'user2@example.com', role: 'ROLE_2' },
            { name: 'User Role 3', email: 'user3@example.com', role: 'ROLE_3' },
            { name: 'User Role 4', email: 'user4@example.com', role: 'ROLE_4' }
        ];

        usersToSeed.forEach(user => {
            db.run(
                `INSERT OR IGNORE INTO users (name, email, role, photo) VALUES (?, ?, ?, ?)`,
                [user.name, user.email, user.role, '/uploads/default-avatar.png'],
                (err) => {
                    if (err) console.error(`Error seeding ${user.name}:`, err.message);
                }
            );
        });
        
        // Update existing users to ensure they have a role if NULL (optional cleanup)
        db.run("UPDATE users SET role = 'ROLE_1' WHERE role IS NULL");
    });

    console.log('✓ Database initialized with Roles');
}

module.exports = { db, initializeDatabase };
