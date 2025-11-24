import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET() {
    try {
        const result = await pool.query('SELECT id, full_name, email, status, last_activity FROM users ORDER BY full_name ASC');
        return NextResponse.json({ users: result.rows });
    } catch (error) {
        return NextResponse.json({ error: String(error) }, { status: 500 });
    }
}
