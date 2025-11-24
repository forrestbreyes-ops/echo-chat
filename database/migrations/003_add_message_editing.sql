-- Migration: Add message editing and deletion support
-- Allows users to edit/delete their own messages with proper tracking

-- Add columns for tracking edits and deletions
ALTER TABLE messages ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS edited_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS edit_count INTEGER DEFAULT 0;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS original_content TEXT;

-- Create index for filtering deleted messages
CREATE INDEX IF NOT EXISTS idx_messages_deleted_at ON messages(deleted_at);

-- Note: We use soft delete (deleted_at) instead of hard delete to maintain message history
-- and references. The content field will be replaced with placeholder text on deletion.
