import { NextRequest, NextResponse } from 'next/server';
import { clearAuthCookie, verifyToken } from '@/lib/auth';
import pool from '@/lib/db';

export async function POST(request: NextRequest) {
    try {
        const token = request.cookies.get('auth-token')?.value;

        // If there's a valid token, delete the session from database
        if (token) {
            const decoded = verifyToken(token);
            if (decoded && decoded.sessionId) {
                await pool.query(
                    'DELETE FROM sessions WHERE id = $1',
                    [decoded.sessionId]
                );
            }
        }

        const response = NextResponse.json({ message: 'Logged out successfully' });
        clearAuthCookie(response);
        return response;
    } catch (error) {
        // Even if there's an error, still clear the cookie
        console.error('Logout error:', error);
        const response = NextResponse.json({ message: 'Logged out successfully' });
        clearAuthCookie(response);
        return response;
    }
}
