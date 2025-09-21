// server.js
const express = require('express');
const http = require('http'); 
const { Server } = require('socket.io'); 
const cors = require('cors');
const dotenv = require('dotenv');
const db = require('./src/db/db');
const authRoutes = require('./src/routes/auth');
const profileRoutes = require('./src/routes/profiles');
const tripRoutes = require('./src/routes/trips');

// Load environment variables
dotenv.config({ path: '.env' });

const app = express();
const port = process.env.PORT || 3000;

// Create an HTTP server using the Express app
const server = http.createServer(app);

// Initialize Socket.io and attach it to the HTTP server
// This must be done BEFORE any routes that depend on it are declared.
const io = new Server(server, {
    cors: {
        origin: '*', 
        methods: ['GET', 'POST']
    }
});



// Now, require your message routes and pass the 'io' instance to them.
const messageRoutes = require('./src/routes/messages')(io);

// Connect to the database
// db.connect()
//     .then(() => console.log('Database connected successfully!'))
//     .catch(err => console.error('Database connection error:', err.stack));

// Middleware
app.use(cors());
app.use(express.json());

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/profiles', profileRoutes); 
app.use('/api/trips', tripRoutes);
app.use('/api/messages', messageRoutes);

// Base route
app.get('/', (req, res) => {
    res.send('Welcome to the Travel Buddy API!');
});

// Start the server using the http server instance, not the express app
server.listen(port, () => {
    console.log(`Server is running on http://localhost:${port}`);
});