const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();

const app = express();
app.use(cors());
app.use(bodyParser.json());

// ✅ servir archivos estáticos (HTML, JS, CSS)
app.use(express.static(__dirname));

// Crear o abrir base de datos
const db = new sqlite3.Database('./usuarios.db', (err) => {
  if (err) console.error('❌ Error al conectar la base de datos:', err.message);
  else console.log('✅ Base de datos conectada');
});

// Crear tabla si no existe
db.run(`CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario TEXT UNIQUE,
  password TEXT
)`);

// Registrar usuario
app.post('/register', (req, res) => {
  const { usuario, password } = req.body;
  db.run(`INSERT INTO usuarios (usuario, password) VALUES (?, ?)`,
    [usuario, password],
    (err) => {
      if (err) {
        console.error(err);
        return res.status(400).json({ error: 'Usuario ya existe o error.' });
      }
      res.json({ mensaje: 'Usuario registrado correctamente.' });
    });
});

// Login
app.post('/login', (req, res) => {
  const { usuario, password } = req.body;
  db.get(`SELECT * FROM usuarios WHERE usuario = ? AND password = ?`,
    [usuario, password],
    (err, row) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ error: 'Error interno.' });
      }
      if (!row) return res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
      res.json({ mensaje: 'Login exitoso', usuario: row.usuario });
    });
});

// Crear usuario admin por defecto
db.run(`INSERT OR IGNORE INTO usuarios (usuario, password) VALUES (?, ?)`, ['Cioffi', '1234']);

// Iniciar servidor
const PORT = 3000;
app.listen(PORT, () => {
  console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
});
