import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import crypto from 'crypto';

export async function POST(request: NextRequest) {
    try {
        const { email } = await request.json();

        if (!email) {
            return NextResponse.json({ error: 'Email is required' }, { status: 400 });
        }

        // Check if user exists
        const result = await pool.query('SELECT id FROM users WHERE email = $1', [email]);

        if (result.rows.length === 0) {
            // Don't reveal if user exists
            return NextResponse.json({ message: 'If email exists, reset link sent' });
        }

        // Generate token
        const token = crypto.randomBytes(32).toString('hex');
        const expires = new Date(Date.now() + 3600000); // 1 hour from now

        // Save token to database
        await pool.query(
            'UPDATE users SET reset_token = $1, reset_token_expires = $2 WHERE email = $3',
            [token, expires, email]
        );

        // Log the link (Mock Email Service)
        const resetLink = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/reset-password?token=${token}`;

        console.log('\n==================================================');
        console.log('📧 MOCK EMAIL SERVICE');
        console.log(`To: ${email}`);
        console.log('Subject: Password Reset Request');
        console.log(`Link: ${resetLink}`);
        console.log('==================================================\n');

        return NextResponse.json({ message: 'Reset link sent' });
    } catch (error) {
        console.error('Forgot password error:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
