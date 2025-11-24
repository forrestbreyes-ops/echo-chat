import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { hashPassword } from '@/lib/auth';

export async function GET() {
    try {
        const defaultPassword = 'password123';
        const hashedPassword = await hashPassword(defaultPassword);

        await pool.query('UPDATE users SET password_hash = $1', [hashedPassword]);

        return NextResponse.json({
            message: 'Success! All users passwords have been reset.',
            newPassword: defaultPassword
        });
    } catch (error) {
        console.error('Bulk reset error:', error);
        return NextResponse.json({ error: 'Failed to reset passwords' }, { status: 500 });
    }
}
