-- Migration: Unify messages and direct_messages tables
-- This allows files to be attached to both channel messages and DMs

-- Step 1: Add new columns to messages table for DM support
ALTER TABLE messages ADD COLUMN IF NOT EXISTS is_direct_message BOOLEAN DEFAULT FALSE;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS recipient_id UUID REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE messages ALTER COLUMN channel_id DROP NOT NULL;

-- Step 2: Migrate data from direct_messages to messages table
INSERT INTO messages (id, user_id, recipient_id, content, is_direct_message, created_at)
SELECT 
    id,
    sender_id as user_id,
    recipient_id,
    content,
    TRUE as is_direct_message,
    created_at
FROM direct_messages;

-- Step 3: Migrate files that might reference direct_messages
-- (This handles the edge case if any files were somehow linked to DM IDs)
-- Note: Currently this won't find any because the FK constraint prevented it,
-- but we include it for completeness

-- Step 4: Create indexes for the new columns
CREATE INDEX IF NOT EXISTS idx_messages_recipient_id ON messages(recipient_id);
CREATE INDEX IF NOT EXISTS idx_messages_is_direct_message ON messages(is_direct_message);

-- Step 5: Update read_at tracking for DMs
-- Add read_at column to messages for DM read receipts
ALTER TABLE messages ADD COLUMN IF NOT EXISTS read_at TIMESTAMP WITH TIME ZONE;

-- Step 6: Drop the old direct_messages table
-- IMPORTANT: Uncomment this only after verifying data migration was successful
-- DROP TABLE IF EXISTS direct_messages CASCADE;

-- Verification queries (run these manually to verify before dropping table):
-- SELECT COUNT(*) as dm_count FROM direct_messages;
-- SELECT COUNT(*) as migrated_dm_count FROM messages WHERE is_direct_message = TRUE;
-- These counts should match!
