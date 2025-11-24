import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import pool from '@/lib/db';

// GET - Get reactions for a message
export async function GET(request: NextRequest, { params }: { params: { messageId: string } }) {
    try {
        const messageId = params.messageId;

        // Get all reactions for this message
        const result = await pool.query(
            `SELECT r.*, u.full_name as user_name
             FROM reactions r
             JOIN users u ON r.user_id = u.id
             WHERE r.message_id = $1
             ORDER BY r.created_at ASC`,
            [messageId]
        );

        // Group by emoji
        const grouped = result.rows.reduce((acc: any, reaction: any) => {
            if (!acc[reaction.emoji]) {
                acc[reaction.emoji] = {
                    emoji: reaction.emoji,
                    count: 0,
                    users: [],
                    userIds: []
                };
            }
            acc[reaction.emoji].count++;
            acc[reaction.emoji].users.push(reaction.user_name);
            acc[reaction.emoji].userIds.push(reaction.user_id);
            return acc;
        }, {});

        return NextResponse.json({ reactions: Object.values(grouped) });
    } catch (error) {
        console.error('Get reactions error:', error);
        return NextResponse.json({ error: 'Failed to fetch reactions' }, { status: 500 });
    }
}

// POST - Add a reaction
export async function POST(request: NextRequest, { params }: { params: { messageId: string } }) {
    try {
        const token = request.cookies.get('auth-token')?.value;
        if (!token) {
            return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
        }

        const decoded = verifyToken(token);
        if (!decoded) {
            return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
        }

        const { emoji } = await request.json();
        const messageId = params.messageId;

        if (!emoji) {
            return NextResponse.json({ error: 'Emoji required' }, { status: 400 });
        }

        // Insert or ignore if already exists
        await pool.query(
            `INSERT INTO reactions (message_id, user_id, emoji)
             VALUES ($1, $2, $3)
             ON CONFLICT (message_id, user_id, emoji) DO NOTHING`,
            [messageId, decoded.userId, emoji]
        );

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Add reaction error:', error);
        return NextResponse.json({ error: 'Failed to add reaction' }, { status: 500 });
    }
}

// DELETE - Remove a reaction
export async function DELETE(request: NextRequest, { params }: { params: { messageId: string } }) {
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
        const emoji = searchParams.get('emoji');
        const messageId = params.messageId;

        if (!emoji) {
            return NextResponse.json({ error: 'Emoji required' }, { status: 400 });
        }

        await pool.query(
            'DELETE FROM reactions WHERE message_id = $1 AND user_id = $2 AND emoji = $3',
            [messageId, decoded.userId, emoji]
        );

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Remove reaction error:', error);
        return NextResponse.json({ error: 'Failed to remove reaction' }, { status: 500 });
    }
}
