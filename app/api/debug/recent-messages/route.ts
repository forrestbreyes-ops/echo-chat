import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET() {
    try {
        const result = await pool.query(`
            SELECT m.id, m.content, m.created_at, m.user_id,
                   u.full_name, u.email
            FROM messages m
            JOIN users u ON m.user_id = u.id
            ORDER BY m.created_at DESC
            LIMIT 20
        `);
        return NextResponse.json({ messages: result.rows });
    } catch (error) {
        return NextResponse.json({ error: String(error) }, { status: 500 });
    }
}
