import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import pool from '@/lib/db';

// GET - Fetch user's notifications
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
        const unreadOnly = searchParams.get('unreadOnly') === 'true';

        let query = `
            SELECT n.*, 
                   u.full_name as from_user_name,
                   u.avatar_url as from_user_avatar,
                   m.content as message_content
            FROM notifications n
            LEFT JOIN users u ON n.from_user_id = u.id
            LEFT JOIN messages m ON n.message_id = m.id
            WHERE n.user_id = $1
        `;

        if (unreadOnly) {
            query += ' AND n.read_at IS NULL';
        }

        query += ' ORDER BY n.created_at DESC LIMIT 50';

        const result = await pool.query(query, [decoded.userId]);

        return NextResponse.json({ notifications: result.rows });
    } catch (error) {
        console.error('Get notifications error:', error);
        return NextResponse.json({ error: 'Failed to fetch notifications' }, { status: 500 });
    }
}

// POST - Mark notification(s) as read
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

        const { notificationId, markAllRead } = await request.json();

        if (markAllRead) {
            // Mark all notifications as read
            await pool.query(
                'UPDATE notifications SET read_at = NOW() WHERE user_id = $1 AND read_at IS NULL',
                [decoded.userId]
            );
        } else if (notificationId) {
            // Mark specific notification as read
            await pool.query(
                'UPDATE notifications SET read_at = NOW() WHERE id = $1 AND user_id = $2',
                [notificationId, decoded.userId]
            );
        } else {
            return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Mark read error:', error);
        return NextResponse.json({ error: 'Failed to mark as read' }, { status: 500 });
    }
}

// DELETE - Clear old notifications
export async function DELETE(request: NextRequest) {
    try {
        const token = request.cookies.get('auth-token')?.value;
        if (!token) {
            return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
        }

        const decoded = verifyToken(token);
        if (!decoded) {
            return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
        }

        // Delete read notifications older than 7 days
        await pool.query(
            `DELETE FROM notifications 
             WHERE user_id = $1 
             AND read_at IS NOT NULL 
             AND read_at < NOW() - INTERVAL '7 days'`,
            [decoded.userId]
        );

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Delete notifications error:', error);
        return NextResponse.json({ error: 'Failed to delete notifications' }, { status: 500 });
    }
}
