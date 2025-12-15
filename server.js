const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { db, initializeDatabase } = require('./database');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));

const uploadsDir = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadsDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname);
        cb(null, 'profile-' + uniqueSuffix + ext);
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowedTypes = /jpeg|jpg|png|gif|webp/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);

        if (extname && mimetype) {
            cb(null, true);
        } else {
            cb(new Error('Only image files are allowed!'));
        }
    }
});

app.get('/api/profile/:id', (req, res) => {
    const userId = req.params.id;

    db.get('SELECT * FROM users WHERE id = ?', [userId], (err, row) => {
        if (err) {
            return res.status(500).json({ error: 'Database error', details: err.message });
        }

        if (!row) {
            return res.status(404).json({ error: 'User not found' });
        }

        res.json(row);
    });
});

app.get('/api/users', (req, res) => {
    db.all('SELECT id, name, email, role FROM users', (err, rows) => {
        if (err) {
            return res.status(500).json({ error: 'Database error', details: err.message });
        }
        res.json(rows);
    });
});

app.put('/api/profile/:id', (req, res) => {
    const userId = req.params.id;
    const { name, email } = req.body;

    if (!name || !email) {
        return res.status(400).json({ error: 'Name and email are required' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        return res.status(400).json({ error: 'Invalid email format' });
    }

    db.run(
        'UPDATE users SET name = ?, email = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [name, email, userId],
        function (err) {
            if (err) {
                if (err.message.includes('UNIQUE constraint failed')) {
                    return res.status(400).json({ error: 'Email already exists' });
                }
                return res.status(500).json({ error: 'Database error', details: err.message });
            }

            if (this.changes === 0) {
                return res.status(404).json({ error: 'User not found' });
            }

            db.get('SELECT * FROM users WHERE id = ?', [userId], (err, row) => {
                if (err) {
                    return res.status(500).json({ error: 'Database error', details: err.message });
                }
                res.json({ message: 'Profile updated successfully', user: row });
            });
        }
    );
});

app.post('/api/profile/:id/photo', upload.single('photo'), (req, res) => {
    const userId = req.params.id;

    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
    }

    const photoPath = '/uploads/' + req.file.filename;

    db.get('SELECT photo FROM users WHERE id = ?', [userId], (err, row) => {
        if (err) {
            return res.status(500).json({ error: 'Database error', details: err.message });
        }

        if (row && row.photo && row.photo !== '/uploads/default-avatar.png') {
            const oldPhotoPath = path.join(__dirname, 'public', row.photo);
            if (fs.existsSync(oldPhotoPath)) {
                fs.unlinkSync(oldPhotoPath);
            }
        }

        db.run(
            'UPDATE users SET photo = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            [photoPath, userId],
            function (err) {
                if (err) {
                    return res.status(500).json({ error: 'Database error', details: err.message });
                }

                if (this.changes === 0) {
                    return res.status(404).json({ error: 'User not found' });
                }

                res.json({ message: 'Photo uploaded successfully', photo: photoPath });
            }
        );
    });
});

initializeDatabase();

app.listen(PORT, () => {
    console.log(`✓ Server running on http://localhost:${PORT}`);
});
