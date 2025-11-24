import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import pool from '@/lib/db';

// GET messages for a channel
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
        const channelId = searchParams.get('channelId');

        if (!channelId) {
            return NextResponse.json({ error: 'Channel ID required' }, { status: 400 });
        }

        // Get messages with user information and files
        const result = await pool.query(
            `SELECT m.id, m.content, m.created_at, m.updated_at,
              u.id as user_id, u.email, u.full_name, u.avatar_url
       FROM messages m
       JOIN users u ON m.user_id = u.id
       WHERE m.channel_id = $1
       ORDER BY m.created_at ASC`,
            [channelId]
        );

        const messages = await Promise.all(result.rows.map(async (row) => {
            // Get files for this message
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
                updated_at: row.updated_at,
                user: {
                    id: row.user_id,
                    email: row.email,
                    full_name: row.full_name,
                    avatar_url: row.avatar_url,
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
        console.error('Get messages error:', error);
        return NextResponse.json({ error: 'Failed to fetch messages' }, { status: 500 });
    }
}

// POST a new message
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

        const { channelId, content, mentions } = await request.json();

        if (!channelId || !content) {
            return NextResponse.json({ error: 'Channel ID and content required' }, { status: 400 });
        }

        // Insert message
        const result = await pool.query(
            `INSERT INTO messages (channel_id, user_id, content, created_at)
       VALUES ($1, $2, $3, NOW())
       RETURNING id, channel_id, user_id, content, created_at`,
            [channelId, decoded.userId, content]
        );

        const messageId = result.rows[0].id;

        // Handle mentions
        if (mentions && Array.isArray(mentions) && mentions.length > 0) {
            for (const mentionedUserId of mentions) {
                // Verify user exists to avoid FK errors
                const userCheck = await pool.query('SELECT id FROM users WHERE id = $1', [mentionedUserId]);
                if (userCheck.rows.length > 0) {
                    // Create mention record
                    await pool.query(
                        'INSERT INTO mentions (message_id, user_id) VALUES ($1, $2)',
                        [messageId, mentionedUserId]
                    );

                    // Create notification
                    await pool.query(
                        `INSERT INTO notifications (user_id, type, message_id, created_at)
                         VALUES ($1, 'mention', $2, NOW())`,
                        [mentionedUserId, messageId]
                    );
                }
            }
        }

        // Get user info
        const userResult = await pool.query(
            'SELECT id, email, full_name, avatar_url FROM users WHERE id = $1',
            [decoded.userId]
        );

        const message = {
            ...result.rows[0],
            user: userResult.rows[0],
        };

        return NextResponse.json({ message });
    } catch (error) {
        console.error('Post message error:', error);
        return NextResponse.json({ error: 'Failed to send message' }, { status: 500 });
    }
}
