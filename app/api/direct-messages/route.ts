import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import pool from '@/lib/db';

// GET direct messages between two users
export async function GET(request: NextRequest) {
    try {
        const token = request.cookies.get('auth-token')?.value;
        if (!token) {
            return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
        }

        const decoded = verifyToken(token);
        if (!decoded) {
            return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
        }

        const { searchParams } = new URL(request.url);
        const otherUserId = searchParams.get('userId');

        if (!otherUserId) {
            return NextResponse.json({ error: 'User ID required' }, { status: 400 });
        }

        // Get direct messages between current user and other user from unified messages table
        const result = await pool.query(
            `SELECT m.id, m.content, m.created_at, m.read_at,
              sender.id as sender_id, sender.email as sender_email, 
              sender.full_name as sender_name, sender.avatar_url as sender_avatar,
              recipient.id as recipient_id, recipient.email as recipient_email,
              recipient.full_name as recipient_name, recipient.avatar_url as recipient_avatar
       FROM messages m
       JOIN users sender ON m.user_id = sender.id
       JOIN users recipient ON m.recipient_id = recipient.id
       WHERE m.is_direct_message = TRUE
         AND ((m.user_id = $1 AND m.recipient_id = $2)
          OR (m.user_id = $2 AND m.recipient_id = $1))
       ORDER BY m.created_at ASC`,
            [decoded.userId, otherUserId]
        );

        const messages = await Promise.all(result.rows.map(async (row) => {
            // Get files for this DM
            const filesResult = await pool.query(
                `SELECT id, name, size, mime_type, storage_path
         FROM files
         WHERE message_id = $1
         ORDER BY created_at ASC`,
                [row.id]
            );

            return {
                id: row.id,
                content: row.content,
                created_at: row.created_at,
                read_at: row.read_at,
                sender: {
                    id: row.sender_id,
                    email: row.sender_email,
                    full_name: row.sender_name,
                    avatar_url: row.sender_avatar,
                },
                recipient: {
                    id: row.recipient_id,
                    email: row.recipient_email,
                    full_name: row.recipient_name,
                    avatar_url: row.recipient_avatar,
                },
                files: filesResult.rows.map(f => ({
                    id: f.id,
                    name: f.name,
                    size: f.size,
                    mimeType: f.mime_type,
                    url: f.storage_path,
                })),
            };
        }));

        return NextResponse.json({ messages });
    } catch (error) {
        console.error('Get DMs error:', error);
        return NextResponse.json({ error: 'Failed to fetch messages' }, { status: 500 });
    }
}

// POST a new direct message
export async function POST(request: NextRequest) {
    try {
        const token = request.cookies.get('auth-token')?.value;
        if (!token) {
            return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
        }

        const decoded = verifyToken(token);
        if (!decoded) {
            return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
        }

        const { recipientId, content } = await request.json();

        if (!recipientId || !content) {
            return NextResponse.json({ error: 'Recipient ID and content required' }, { status: 400 });
        }

        // Insert direct message into unified messages table
        const result = await pool.query(
            `INSERT INTO messages (user_id, recipient_id, content, is_direct_message, created_at)
       VALUES ($1, $2, $3, TRUE, NOW())
       RETURNING id, user_id, recipient_id, content, created_at, read_at`,
            [decoded.userId, recipientId, content]
        );

        // Get sender and recipient info
        const senderResult = await pool.query(
            'SELECT id, email, full_name, avatar_url FROM users WHERE id = $1',
            [decoded.userId]
        );

        const recipientResult = await pool.query(
            'SELECT id, email, full_name, avatar_url FROM users WHERE id = $1',
            [recipientId]
        );

        const message = {
            ...result.rows[0],
            sender: senderResult.rows[0],
            recipient: recipientResult.rows[0],
        };

        return NextResponse.json({ message });
    } catch (error) {
        console.error('Post DM error:', error);
        return NextResponse.json({ error: 'Failed to send message' }, { status: 500 });
    }
}
