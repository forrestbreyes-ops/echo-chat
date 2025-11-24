import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET() {
    try {
        await pool.query(`
            -- Sessions table for tracking user authentication sessions
            CREATE TABLE IF NOT EXISTS sessions (
              id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
              user_id UUID REFERENCES users(id) ON DELETE CASCADE,
              token_hash VARCHAR(255) UNIQUE NOT NULL,
              device_info TEXT,
              ip_address VARCHAR(45),
              created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
              last_active TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
              expires_at TIMESTAMP WITH TIME ZONE NOT NULL
            );

            -- Create indexes for sessions
            CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
            CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);
            CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
        `);
        return NextResponse.json({ message: 'Sessions table created successfully' });
    } catch (error) {
        console.error('Migration error:', error);
        return NextResponse.json({ error: 'Failed to create sessions table', details: error }, { status: 500 });
    }
}
