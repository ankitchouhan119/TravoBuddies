// // src/routes/messages.js
// const express = require('express');
// const router = express.Router();
// const db = require('../db/db');
// const auth = require('../middleware/auth');

// // This function will be called from server.js to pass the Socket.io instance
// module.exports = (io) => {

//     // WebSocket event listener
//     io.on('connection', (socket) => {
//         console.log(`User connected: ${socket.id}`);

//         // Handle incoming messages
//         socket.on('sendMessage', async (data) => {
//             const { senderId, receiverId, content } = data;

//             try {
//                 // Save the message to the database
//                 const newMessage = await db.query(
//                     'INSERT INTO messages (sender_id, receiver_id, content) VALUES ($1, $2, $3) RETURNING *',
//                     [senderId, receiverId, content]
//                 );
                
//                 // Emit the new message to the intended recipient
//                 io.emit('receiveMessage', newMessage.rows[0]);
                
//             } catch (err) {
//                 console.error('Error saving message:', err.message);
//             }
//         });

//         socket.on('disconnect', () => {
//             console.log(`User disconnected: ${socket.id}`);
//         });
//     });

//     // --- REST API Routes (Still useful for conversation history) ---

//     // @route   GET /api/messages/:otherUserId
//     // @desc    Get all messages between the current user and another user
//     // @access  Private
//     router.get('/:otherUserId', auth, async (req, res) => {
//         const userId = req.user.userId;
//         const otherUserId = req.params.otherUserId;

//         try {
//             const messages = await db.query(
//                 `SELECT * FROM messages
//                  WHERE (sender_id = $1 AND receiver_id = $2)
//                     OR (sender_id = $2 AND receiver_id = $1)
//                  ORDER BY sent_at ASC`,
//                 [userId, otherUserId]
//             );
//             res.json(messages.rows);
//         } catch (err) {
//             console.error(err.message);
//             res.status(500).send('Server Error');
//         }
//     });

//     // @route   GET /api/messages/conversations
//     // @desc    Get a list of all conversations for the current user
//     // @access  Private
//     router.get('/conversations', auth, async (req, res) => {
//         const userId = req.user.userId;

//         try {
//             const conversations = await db.query(
//                 `SELECT
//                     CASE
//                         WHEN sender_id = $1 THEN receiver_id
//                         ELSE sender_id
//                     END AS other_user_id,
//                     MAX(sent_at) as last_message_time
//                 FROM messages
//                 WHERE sender_id = $1 OR receiver_id = $1
//                 GROUP BY other_user_id
//                 ORDER BY last_message_time DESC`,
//                 [userId]
//             );

//             const conversationList = [];
//             for (let row of conversations.rows) {
//                 const otherUser = await db.query('SELECT id, name FROM profiles WHERE user_id = $1', [row.other_user_id]);
//                 if (otherUser.rows.length > 0) {
//                     conversationList.push({
//                         userId: otherUser.rows[0].id,
//                         name: otherUser.rows[0].name,
//                         lastMessageTime: row.last_message_time
//                     });
//                 }
//             }

//             res.json(conversationList);
//         } catch (err) {
//             console.error(err.message);
//             res.status(500).send('Server Error');
//         }
//     });

//     return router;
// };


// -----------------------------------------------------------------------------------------



// // src/routes/messages.js
// const express = require('express');
// const router = express.Router();
// const db = require('../db/db');
// const auth = require('../middleware/auth');
// const jwt = require('jsonwebtoken');

// // A map to store the user's ID linked to their socket ID
// const users = {};

// // This function will be called from server.js to pass the Socket.io instance
// module.exports = (io) => {

//     // WebSocket event listener
//     io.on('connection', (socket) => {
//         console.log(`User connected: ${socket.id}`);

//         // Handle authentication and user mapping
//         socket.on('join', (token) => {
//             try {
//                 const decoded = jwt.verify(token, process.env.JWT_SECRET);
//                 const userId = decoded.user.userId;

//                 // Map the user ID to their socket ID
//                 users[userId] = socket.id;
//                 console.log(`User ${userId} authenticated and joined.`);
//             } catch (err) {
//                 console.error('Authentication error:', err.message);
//                 socket.emit('auth_error', { msg: 'Invalid token, authentication failed.' });
//                 socket.disconnect(); // Disconnect unauthenticated user
//             }
//         });

//         // Handle incoming messages
//         socket.on('sendMessage', async (data) => {
//             const { senderId, receiverId, content } = data;

//             // Security Check: Is the sender authenticated and is the sender's ID correct?
//             if (users[senderId] !== socket.id) {
//                 console.log('Unauthorized message attempt.');
//                 socket.emit('auth_error', { msg: 'Unauthorized message.' });
//                 return;
//             }

//             try {
//                 // Save the message to the database
//                 const newMessage = await db.query(
//                     'INSERT INTO messages (sender_id, receiver_id, content) VALUES ($1, $2, $3) RETURNING *',
//                     [senderId, receiverId, content]
//                 );

//                 // Find the receiver's socket ID from our users map
//                 const receiverSocketId = users[receiverId];

//                 // If the receiver is online, emit the message to them directly
//                 if (receiverSocketId) {
//                     io.to(receiverSocketId).emit('receiveMessage', newMessage.rows[0]);
//                 }

//                 // Also emit the message back to the sender so they can see it instantly
//                 io.to(socket.id).emit('receiveMessage', newMessage.rows[0]);

//             } catch (err) {
//                 console.error('Error saving message:', err.message);
//             }
//         });

//         socket.on('disconnect', () => {
//             console.log(`User disconnected: ${socket.id}`);
//             // Remove the user from our map on disconnect
//             for (let userId in users) {
//                 if (users[userId] === socket.id) {
//                     delete users[userId];
//                     break;
//                 }
//             }
//         });
//     });

//     // --- REST API Routes (Still useful for conversation history) ---

//     // @route   GET /api/messages/:otherUserId
//     // @desc    Get all messages between the current user and another user
//     // @access  Private
//     router.get('/:otherUserId', auth, async (req, res) => {
//         const userId = req.user.userId;
//         const otherUserId = req.params.otherUserId;

//         try {
//             const messages = await db.query(
//                 `SELECT * FROM messages
//                  WHERE (sender_id = $1 AND receiver_id = $2)
//                     OR (sender_id = $2 AND receiver_id = $1)
//                  ORDER BY sent_at ASC`,
//                 [userId, otherUserId]
//             );
//             res.json(messages.rows);
//         } catch (err) {
//             console.error(err.message);
//             res.status(500).send('Server Error');
//         }
//     });

//     // @route   GET /api/messages/conversations
//     // @desc    Get a list of all conversations for the current user
//     // @access  Private
//     router.get('/conversations', auth, async (req, res) => {
//         const userId = req.user.userId;

//         try {
//             const conversations = await db.query(
//                 `SELECT
//                     CASE
//                         WHEN sender_id = $1 THEN receiver_id
//                         ELSE sender_id
//                     END AS other_user_id,
//                     MAX(sent_at) as last_message_time
//                 FROM messages
//                 WHERE sender_id = $1 OR receiver_id = $1
//                 GROUP BY other_user_id
//                 ORDER BY last_message_time DESC`,
//                 [userId]
//             );

//             const conversationList = [];
//             for (let row of conversations.rows) {
//                 const otherUser = await db.query('SELECT id, name FROM profiles WHERE user_id = $1', [row.other_user_id]);
//                 if (otherUser.rows.length > 0) {
//                     conversationList.push({
//                         userId: otherUser.rows[0].id,
//                         name: otherUser.rows[0].name,
//                         lastMessageTime: row.last_message_time
//                     });
//                 }
//             }

//             res.json(conversationList);
//         } catch (err) {
//             console.error(err.message);
//             res.status(500).send('Server Error');
//         }
//     });

//     return router;
// };



// ------------------------------------------------------------------------------------

// src/routes/messages.js
const express = require('express');
const router = express.Router();
const db = require('../db/db');
const auth = require('../middleware/auth');
const jwt = require('jsonwebtoken');

// A map to store the user's ID linked to their socket ID
const users = {};

// This function will be called from server.js to pass the Socket.io instance
module.exports = (io) => {

    // WebSocket event listener
    io.on('connection', (socket) => {
        console.log(`User connected: ${socket.id}`);

        // // Handle authentication and user mapping
        // socket.on('join', (token) => {
        //     try {
        //         const decoded = jwt.verify(token, process.env.JWT_SECRET);
        //         const userId = decoded.user.userId;

        //         // Map the user ID to their socket ID
        //         users[userId] = socket.id;
        //         console.log(`User ${userId} authenticated and joined.`);
        //     } catch (err) {
        //         console.error('Authentication error:', err.message);
        //         socket.emit('auth_error', { msg: 'Invalid token, authentication failed.' });
        //         socket.disconnect(); // Disconnect unauthenticated user
        //     }
        // });

        // Handle authentication and user mapping
        socket.on('join', (token) => {
            try {
                const decoded = jwt.verify(token, process.env.JWT_SECRET);
                const userId = decoded.userId; // CHANGE HERE: Access userId directly from decoded object

                // Map the user ID to their socket ID
                users[userId] = socket.id;
                console.log(`User ${userId} authenticated and joined.`);
            } catch (err) {
                console.error('Authentication error:', err.message);
                socket.emit('auth_error', { msg: 'Invalid token, authentication failed.' });
                socket.disconnect(); // Disconnect unauthenticated user
            }
        });

        // Handle incoming messages
        socket.on('sendMessage', async (data) => {
            const { receiverId, content } = data;
            
            // Get senderId from the authenticated user map
            let senderId;
            for (let id in users) {
                if (users[id] === socket.id) {
                    senderId = id;
                    break;
                }
            }
            
            // Security Check: If senderId is not found, the user is not authenticated
            if (!senderId) {
                console.log('Unauthorized message attempt: Sender ID not found.');
                socket.emit('auth_error', { msg: 'Unauthorized message.' });
                return;
            }

            try {
                // Save the message to the database
                const newMessage = await db.query(
                    'INSERT INTO messages (sender_id, receiver_id, content) VALUES ($1, $2, $3) RETURNING *',
                    [senderId, receiverId, content]
                );

                // Find the receiver's socket ID from our users map
                const receiverSocketId = users[receiverId];

                // If the receiver is online, emit the message to them directly
                if (receiverSocketId) {
                    io.to(receiverSocketId).emit('receiveMessage', newMessage.rows[0]);
                }

                // Also emit the message back to the sender
                io.to(socket.id).emit('receiveMessage', newMessage.rows[0]);
                
            } catch (err) {
                console.error('Error saving message:', err.message);
            }
        });

        socket.on('disconnect', () => {
            console.log(`User disconnected: ${socket.id}`);
            // Remove the user from our map on disconnect
            for (let userId in users) {
                if (users[userId] === socket.id) {
                    delete users[userId];
                    break;
                }
            }
        });
    });

    // --- REST API Routes (Still useful for conversation history) ---

    // @route   GET /api/messages/:otherUserId
    // @desc    Get all messages between the current user and another user
    // @access  Private
    router.get('/:otherUserId', auth, async (req, res) => {
        const userId = req.user.userId;
        const otherUserId = req.params.otherUserId;

        try {
            const messages = await db.query(
                `SELECT * FROM messages
                 WHERE (sender_id = $1 AND receiver_id = $2)
                    OR (sender_id = $2 AND receiver_id = $1)
                 ORDER BY sent_at ASC`,
                [userId, otherUserId]
            );
            res.json(messages.rows);
        } catch (err) {
            console.error(err.message);
            res.status(500).send('Server Error');
        }
    });

    // @route   GET /api/messages/conversations
    // @desc    Get a list of all conversations for the current user
    // @access  Private
    router.get('/conversations', auth, async (req, res) => {
        const userId = req.user.userId;

        try {
            const conversations = await db.query(
                `SELECT
                    CASE
                        WHEN sender_id = $1 THEN receiver_id
                        ELSE sender_id
                    END AS other_user_id,
                    MAX(sent_at) as last_message_time
                FROM messages
                WHERE sender_id = $1 OR receiver_id = $1
                GROUP BY other_user_id
                ORDER BY last_message_time DESC`,
                [userId]
            );

            const conversationList = [];
            for (let row of conversations.rows) {
                const otherUser = await db.query('SELECT id, name FROM profiles WHERE user_id = $1', [row.other_user_id]);
                if (otherUser.rows.length > 0) {
                    conversationList.push({
                        userId: otherUser.rows[0].id,
                        name: otherUser.rows[0].name,
                        lastMessageTime: row.last_message_time
                    });
                }
            }

            res.json(conversationList);
        } catch (err) {
            console.error(err.message);
            res.status(500).send('Server Error');
        }
    });

    return router;
};