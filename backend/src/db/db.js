// src/db/db.js
const { Pool } = require('pg');
const dotenv = require('dotenv'); // Import dotenv

// Load environment variables for this module
dotenv.config();

const pool = new Pool({
    user: process.env.PG_USER,
    host: process.env.PG_HOST,
    database: process.env.PG_DATABASE,
    password: process.env.PG_PASSWORD,
    port: process.env.PG_PORT,
    ssl: {
        rejectUnauthorized: false
    }
});

// A simple query to check connection
pool.query('SELECT NOW()', (err, res) => {
    if (err) {
        console.error('Error connecting to the database:', err.stack);
    } else {
        console.log('Database connected successfully!');
    }
});

module.exports = {
    query: (text, params) => pool.query(text, params),
};