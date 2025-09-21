// src/routes/trips.js
const express = require('express');
const router = express.Router();
const db = require('../db/db');
const auth = require('../middleware/auth');

// @route   POST /api/trips
// @desc    Create a new trip
// @access  Private
router.post('/', auth, async (req, res) => {
    const { destination, start_date, end_date, description } = req.body;
    const userId = req.user.userId;

    try {
        const newTrip = await db.query(
            'INSERT INTO trips (user_id, destination, start_date, end_date, description) VALUES ($1, $2, $3, $4, $5) RETURNING *',
            [userId, destination, start_date, end_date, description]
        );
        res.status(201).json({ msg: 'Trip created successfully', trip: newTrip.rows[0] });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   GET /api/trips/me
// @desc    Get all trips for the current user
// @access  Private
router.get('/me', auth, async (req, res) => {
    try {
        const myTrips = await db.query('SELECT * FROM trips WHERE user_id = $1 ORDER BY start_date DESC', [req.user.userId]);
        res.json(myTrips.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

router.get('/matches', auth, async (req, res) => {
    const userId = req.user.userId;

    try {
        const userProfileResult = await db.query('SELECT hobbies FROM profiles WHERE user_id = $1', [userId]);
        const userTripsResult = await db.query('SELECT destination FROM trips WHERE user_id = $1', [userId]);

        if (userProfileResult.rows.length === 0 || userTripsResult.rows.length === 0) {
            return res.status(404).json({ msg: 'Please complete your profile and create a trip to find a match.' });
        }

        const currentUserHobbies = userProfileResult.rows[0].hobbies || [];
        const currentUserDestinations = userTripsResult.rows.map(trip => trip.destination);

        // Corrected SQL query
        const matches = await db.query(
            `SELECT p.*, t.destination, t.start_date, t.end_date FROM profiles AS p
             JOIN trips AS t ON p.user_id = t.user_id
             WHERE p.user_id != $1
             AND t.destination = ANY($2::text[])
             AND p.hobbies ?| $3::text[]`, // Direct usage of the `?|` operator with a text array
            [userId, currentUserDestinations, currentUserHobbies]
        );

        res.json(matches.rows);

    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});


router.put('/:id', auth, async (req, res) => {
    const tripId = req.params.id;
    const userId = req.user.userId;
    console.log(`Attempting to update Trip ID: ${tripId} by User ID: ${userId}`);
    const { destination, start_date, end_date, description } = req.body;

    try {
        // Find the trip and ensure it belongs to the authenticated user
        const trip = await db.query('SELECT * FROM trips WHERE id = $1 AND user_id = $2', [tripId, userId]);

        if (trip.rows.length === 0) {
            return res.status(404).json({ msg: 'Trip not found or you do not have permission to edit this trip' });
        }

        // Update the trip with new data
        const updatedTrip = await db.query(
            `UPDATE trips SET
             destination = COALESCE($1, destination),
             start_date = COALESCE($2, start_date),
             end_date = COALESCE($3, end_date),
             description = COALESCE($4, description)
             WHERE id = $5
             RETURNING *`,
            [destination, start_date, end_date, description, tripId]
        );

        res.json({ msg: 'Trip updated successfully', trip: updatedTrip.rows[0] });

    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

router.delete('/:id', auth, async (req, res) => {
    const tripId = req.params.id;
    const userId = req.user.userId;

    try {
        // Find the trip and ensure it belongs to the authenticated user
        const trip = await db.query('SELECT * FROM trips WHERE id = $1 AND user_id = $2', [tripId, userId]);

        if (trip.rows.length === 0) {
            return res.status(404).json({ msg: 'Trip not found or you do not have permission to delete this trip' });
        }

        // Delete the trip
        await db.query('DELETE FROM trips WHERE id = $1', [tripId]);

        res.json({ msg: 'Trip deleted successfully' });

    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});


module.exports = router;