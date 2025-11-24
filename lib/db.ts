import { Pool } from 'pg';

// PostgreSQL connection pool
const pool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgresql://localhost/echo_db',
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
});

// Test connection
pool.on('connect', () => {
    console.log('✅ Connected to PostgreSQL database');
});

pool.on('error', (err) => {
    console.error('❌ Unexpected error on idle client', err);
    process.exit(-1);
});

export default pool;

// TypeScript interfaces for database models
export interface User {
    id: string;
    email: string;
    password_hash: string;
    full_name: string;
    avatar_url?: string;
    created_at: Date;
    last_seen?: Date;
}

export interface Channel {
    id: string;
    name: string;
    description?: string;
    is_private: boolean;
    created_by?: string;
    created_at: Date;
}

export interface Message {
    id: string;
    channel_id: string;
    user_id: string;
    content: string;
    parent_message_id?: string;
    created_at: Date;
    updated_at?: Date;
}

export interface DirectMessage {
    id: string;
    sender_id: string;
    recipient_id: string;
    content: string;
    created_at: Date;
    read_at?: Date;
}

export interface FileUpload {
    id: string;
    name: string;
    size: number;
    mime_type: string;
    storage_path: string;
    uploaded_by: string;
    message_id?: string;
    created_at: Date;
}
