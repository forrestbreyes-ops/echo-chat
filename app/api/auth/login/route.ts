import { NextRequest, NextResponse } from 'next/server';
import { comparePassword, generateToken, setAuthCookie, hashToken, generateSessionId } from '@/lib/auth';
import pool from '@/lib/db';

export async function POST(request: NextRequest) {
    try {
        const { email, password } = await request.json();

        // Validation
        if (!email || !password) {
            return NextResponse.json(
                { error: 'Email and password are required' },
                { status: 400 }
            );
        }

        // Find user by email
        const result = await pool.query(
            'SELECT id, email, password_hash, full_name, avatar_url, created_at, last_seen FROM users WHERE email = $1',
            [email]
        );

        if (result.rows.length === 0) {
            return NextResponse.json(
                { error: 'Invalid email or password' },
                { status: 401 }
            );
        }

        const user = result.rows[0];

        // Verify password
        const isValidPassword = await comparePassword(password, user.password_hash);
        if (!isValidPassword) {
            return NextResponse.json(
                { error: 'Invalid email or password' },
                { status: 401 }
            );
        }

        // Update last_seen
        await pool.query(
            'UPDATE users SET last_seen = NOW() WHERE id = $1',
            [user.id]
        );

        // Generate session ID
        const sessionId = generateSessionId();

        // Generate JWT token with session ID
        const token = generateToken({
            userId: user.id,
            email: user.email,
            sessionId,
        });

        // Get device info and IP address
        const userAgent = request.headers.get('user-agent') || 'Unknown device';
        const forwardedFor = request.headers.get('x-forwarded-for');
        const ipAddress = forwardedFor ? forwardedFor.split(',')[0] : request.ip || 'Unknown';

        // Create session record in database
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + 7); // 7 days from now

        await pool.query(
            `INSERT INTO sessions (id, user_id, token_hash, device_info, ip_address, expires_at)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [sessionId, user.id, hashToken(token), userAgent, ipAddress, expiresAt]
        );

        // Create response
        const response = NextResponse.json({
            message: 'Login successful',
            user: {
                id: user.id,
                email: user.email,
                full_name: user.full_name,
                avatar_url: user.avatar_url,
                created_at: user.created_at,
                last_seen: new Date(),
            },
        });

        // Set auth cookie
        setAuthCookie(response, token);

        return response;
    } catch (error) {
        console.error('Login error:', error);
        return NextResponse.json(
            { error: 'An error occurred during login' },
            { status: 500 }
        );
    }
}
