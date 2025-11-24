const { Pool } = require('pg');

const pool = new Pool({
    connectionString: 'postgresql://localhost/echo_db'
});

async function debugMessages() {
    try {
        // Get the last 10 messages with user info and files
        const result = await pool.query(`
      SELECT 
        m.id as message_id, 
        m.content, 
        m.created_at,
        u.id as user_id,
        u.full_name,
        u.email,
        f.id as file_id,
        f.name as file_name,
        f.uploaded_by
      FROM messages m
      JOIN users u ON m.user_id = u.id
      LEFT JOIN files f ON f.message_id = m.id
      ORDER BY m.created_at DESC
      LIMIT 10
    `);

        console.log('\n=== Recent Messages with User Info and Files ===\n');
        result.rows.forEach(row => {
            console.log(`Message ID: ${row.message_id}`);
            console.log(`  Content: ${row.content}`);
            console.log(`  User: ${row.full_name} (${row.email}) [ID: ${row.user_id}]`);
            if (row.file_id) {
                console.log(`  File: ${row.file_name} [ID: ${row.file_id}]`);
                console.log(`  Uploaded by: ${row.uploaded_by}`);
            }
            console.log(`  Created: ${row.created_at}`);
            console.log('---');
        });

        await pool.end();
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

debugMessages();
