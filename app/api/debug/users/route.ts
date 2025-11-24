import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET() {
    try {
        const result = await pool.query('SELECT id, full_name, email FROM users');
        return NextResponse.json({ users: result.rows });
    } catch (error) {
        return NextResponse.json({ error: error }, { status: 500 });
    }
}
