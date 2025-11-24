import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import pool from '@/lib/db';

// GET all sessions for the current user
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

        // Get all active sessions for this user
        const result = await pool.query(
            `SELECT id, device_info, ip_address, created_at, last_active, expires_at
             FROM sessions
             WHERE user_id = $1 AND expires_at > NOW()
             ORDER BY last_active DESC`,
            [decoded.userId]
        );

        return NextResponse.json({ sessions: result.rows });
    } catch (error) {
        console.error('Get sessions error:', error);
        return NextResponse.json({ error: 'Failed to fetch sessions' }, { status: 500 });
    }
}

// DELETE a specific session (logout from that device)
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

        const { searchParams } = new URL(request.url);
        const sessionId = searchParams.get('sessionId');

        if (!sessionId) {
            return NextResponse.json({ error: 'Session ID required' }, { status: 400 });
        }

        // Delete the session (only if it belongs to the current user)
        const result = await pool.query(
            `DELETE FROM sessions
             WHERE id = $1 AND user_id = $2
             RETURNING id`,
            [sessionId, decoded.userId]
        );

        if (result.rowCount === 0) {
            return NextResponse.json({ error: 'Session not found or unauthorized' }, { status: 404 });
        }

        return NextResponse.json({ success: true, message: 'Session deleted' });
    } catch (error) {
        console.error('Delete session error:', error);
        return NextResponse.json({ error: 'Failed to delete session' }, { status: 500 });
    }
}
