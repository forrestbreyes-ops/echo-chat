import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import pool from '@/lib/db';

export async function GET(request: NextRequest) {
    try {
        // Get token from cookie
        const token = request.cookies.get('auth-token')?.value;
        console.log('Auth Debug - Token from cookie:', token ? 'Found' : 'Missing');

        if (!token) {
            console.log('Auth Debug - No token found in cookies');
            return NextResponse.json(
                { error: 'Not authenticated' },
                { status: 401 }
            );
        }

        // Verify token
        const decoded = verifyToken(token);
        console.log('Auth Debug - Token verification result:', decoded ? 'Valid' : 'Invalid');

        if (!decoded) {
            console.log('Auth Debug - Token verification failed');
            return NextResponse.json(
                { error: 'Invalid token' },
                { status: 401 }
            );
        }

        // Get user from database
        const result = await pool.query(
            'SELECT id, email, full_name, avatar_url, created_at, last_seen FROM users WHERE id = $1',
            [decoded.userId]
        );

        if (result.rows.length === 0) {
            return NextResponse.json(
                { error: 'User not found' },
                { status: 404 }
            );
        }

        const user = result.rows[0];

        return NextResponse.json({
            user: {
                id: user.id,
                email: user.email,
                full_name: user.full_name,
                avatar_url: user.avatar_url,
                created_at: user.created_at,
                last_seen: user.last_seen,
            },
        });
    } catch (error) {
        console.error('Get user error:', error);
        return NextResponse.json(
            { error: 'An error occurred' },
            { status: 500 }
        );
    }
}
