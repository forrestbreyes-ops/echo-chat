import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import pool from '@/lib/db';

// GET channels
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

        // Get all channels
        const result = await pool.query(
            `SELECT id, name, description, is_private, created_at
       FROM channels
       WHERE is_private = FALSE
       ORDER BY name ASC`
        );

        return NextResponse.json({ channels: result.rows });
    } catch (error) {
        console.error('Get channels error:', error);
        return NextResponse.json({ error: 'Failed to fetch channels' }, { status: 500 });
    }
}
