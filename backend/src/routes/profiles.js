// src/routes/profiles.js
const express = require('express');
const router = express.Router();
const db = require('../db/db');
const auth = require('../middleware/auth');

// @route   POST /api/profiles
// @desc    Create or update a user profile
// @access  Private
router.post('/', auth, async (req, res) => {
    const { name, age, city, hobbies, bio, profile_picture_url } = req.body;
    const userId = req.user.userId;

    // Convert the hobbies array to a JSON string
    const hobbiesJSON = JSON.stringify(hobbies);

    try {
        const profileExists = await db.query('SELECT * FROM profiles WHERE user_id = $1', [userId]);

        if (profileExists.rows.length > 0) {
            // Update the existing profile
            const updatedProfile = await db.query(
                `UPDATE profiles SET
                 name = COALESCE($1, name),
                 age = COALESCE($2, age),
                 city = COALESCE($3, city),
                 hobbies = COALESCE($4, hobbies),
                 bio = COALESCE($5, bio),
                 profile_picture_url = COALESCE($6, profile_picture_url)
                 WHERE user_id = $7
                 RETURNING *`,
                [name, age, city, hobbiesJSON, bio, profile_picture_url, userId]
            );
            return res.json({ msg: 'Profile updated successfully', profile: updatedProfile.rows[0] });
        }

        // Create a new profile
        const newProfile = await db.query(
            'INSERT INTO profiles (user_id, name, age, city, hobbies, bio, profile_picture_url) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *',
            [userId, name, age, city, hobbiesJSON, bio, profile_picture_url]
        );
        res.status(201).json({ msg: 'Profile created successfully', profile: newProfile.rows[0] });

    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   GET /api/profiles/me
// @desc    Get current user's profile
// @access  Private
router.get('/me', auth, async (req, res) => {
    try {
        const profile = await db.query('SELECT * FROM profiles WHERE user_id = $1', [req.user.userId]);

        if (profile.rows.length === 0) {
            return res.status(404).json({ msg: 'Profile not found' });
        }

        res.json(profile.rows[0]);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

module.exports = router;