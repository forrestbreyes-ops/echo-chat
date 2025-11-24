import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET() {
    try {
        // Try to enable replication for the tables
        // Note: This might fail if the publication doesn't exist, but 'supabase_realtime' is default.
        await pool.query(`
            ALTER PUBLICATION supabase_realtime ADD TABLE messages;
            ALTER PUBLICATION supabase_realtime ADD TABLE direct_messages;
        `);
        return NextResponse.json({ message: 'Replication enabled' });
    } catch (error) {
        console.error('Replication error:', error);
        return NextResponse.json({ error: 'Failed to enable replication', details: error }, { status: 500 });
    }
}
