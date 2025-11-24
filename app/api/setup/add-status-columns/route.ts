import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET() {
    try {
        await pool.query(`
            ALTER TABLE users ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'offline';
            ALTER TABLE users ADD COLUMN IF NOT EXISTS last_activity TIMESTAMP WITH TIME ZONE DEFAULT NOW();
        `);
        return NextResponse.json({ message: 'Status columns added successfully' });
    } catch (error) {
        console.error('Migration error:', error);
        return NextResponse.json({ error: 'Failed to add status columns', details: error }, { status: 500 });
    }
}
