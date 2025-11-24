import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import pool from '@/lib/db';

// GET all users (for DM list)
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

        // Get all users except current user
        const result = await pool.query(
            `SELECT id, email, full_name, avatar_url, status, last_activity
       FROM users
       WHERE id != $1
       ORDER BY full_name ASC`,
            [decoded.userId]
        );

        // Determine online status: if last_activity was within 60 seconds, they're online
        const usersWithStatus = result.rows.map(user => {
            const lastActivity = user.last_activity ? new Date(user.last_activity) : null;
            const now = new Date();
            const isOnline = lastActivity && (now.getTime() - lastActivity.getTime()) < 60000; // 60 seconds

            return {
                ...user,
                status: isOnline ? 'online' : 'offline'
            };
        });

        return NextResponse.json({ users: usersWithStatus });
    } catch (error) {
        console.error('Get users error:', error);
        return NextResponse.json({ error: 'Failed to fetch users' }, { status: 500 });
    }
}
