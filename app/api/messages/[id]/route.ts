import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import pool from '@/lib/db';

// PATCH - Edit a message
export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const token = request.cookies.get('auth-token')?.value;
        if (!token) {
            return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
        }

        const decoded = verifyToken(token);
        if (!decoded) {
            return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
        }

        const { content } = await request.json();
        const messageId = params.id;

        if (!content || content.trim() === '') {
            return NextResponse.json({ error: 'Content required' }, { status: 400 });
        }

        // Get the message to verify ownership and store original content if first edit
        const messageResult = await pool.query(
            'SELECT user_id, content, original_content, deleted_at FROM messages WHERE id = $1',
            [messageId]
        );

        if (messageResult.rows.length === 0) {
            return NextResponse.json({ error: 'Message not found' }, { status: 404 });
        }

        const message = messageResult.rows[0];

        // Check if user owns the message
        if (message.user_id !== decoded.userId) {
            return NextResponse.json({ error: 'Not authorized to edit this message' }, { status: 403 });
        }

        // Check if message is deleted
        if (message.deleted_at) {
            return NextResponse.json({ error: 'Cannot edit deleted message' }, { status: 400 });
        }

        // Store original content on first edit
        const originalContent = message.original_content || message.content;

        // Update the message
        const result = await pool.query(
            `UPDATE messages 
             SET content = $1, 
                 edited_at = NOW(), 
                 edit_count = edit_count + 1,
                 original_content = $2
             WHERE id = $3
             RETURNING id, content, edited_at, edit_count`,
            [content, originalContent, messageId]
        );

        return NextResponse.json({
            success: true,
            message: result.rows[0]
        });
    } catch (error) {
        console.error('Edit message error:', error);
        return NextResponse.json({ error: 'Failed to edit message' }, { status: 500 });
    }
}

// DELETE - Delete a message (soft delete)
export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const token = request.cookies.get('auth-token')?.value;
        if (!token) {
            return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
        }

        const decoded = verifyToken(token);
        if (!decoded) {
            return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
        }

        const messageId = params.id;

        // Get the message to verify ownership
        const messageResult = await pool.query(
            'SELECT user_id, deleted_at FROM messages WHERE id = $1',
            [messageId]
        );

        if (messageResult.rows.length === 0) {
            return NextResponse.json({ error: 'Message not found' }, { status: 404 });
        }

        const message = messageResult.rows[0];

        // Check if user owns the message
        if (message.user_id !== decoded.userId) {
            return NextResponse.json({ error: 'Not authorized to delete this message' }, { status: 403 });
        }

        // Check if already deleted
        if (message.deleted_at) {
            return NextResponse.json({ error: 'Message already deleted' }, { status: 400 });
        }

        // Soft delete the message
        await pool.query(
            'UPDATE messages SET content = $1, deleted_at = NOW() WHERE id = $2',
            ['[Message deleted]', messageId]
        );

        return NextResponse.json({
            success: true,
            message: 'Message deleted'
        });
    } catch (error) {
        console.error('Delete message error:', error);
        return NextResponse.json({ error: 'Failed to delete message' }, { status: 500 });
    }
}
