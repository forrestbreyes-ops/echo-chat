const { Pool } = require('pg');

const pool = new Pool({
    connectionString: 'postgresql://localhost/echo_db'
});

async function checkAuth() {
    try {
        console.log('\n=== User IDs ===\n');

        // Get all users
        const users = await pool.query('SELECT id, full_name, email FROM users ORDER BY full_name');
        users.rows.forEach(user => {
            console.log(`${user.full_name}: ${user.id}`);
            console.log(`  Email: ${user.email}`);
            console.log('');
        });

        // Check the last file upload
        console.log('\n=== Last File Upload Details ===\n');
        const fileInfo = await pool.query(`
      SELECT 
        f.id, f.name, f.created_at,
        f.uploaded_by,
        f.message_id,
        m.user_id as message_user_id,
        uploader.full_name as uploader_name,
        msg_sender.full_name as message_sender_name
      FROM files f
      LEFT JOIN messages m ON f.message_id = m.id
      LEFT JOIN users uploader ON f.uploaded_by = uploader.id
      LEFT JOIN users msg_sender ON m.user_id = msg_sender.id
      ORDER BY f.created_at DESC
      LIMIT 1
    `);

        if (fileInfo.rows.length > 0) {
            const file = fileInfo.rows[0];
            console.log(`File: ${file.name}`);
            console.log(`Uploaded by ID: ${file.uploaded_by} (${file.uploader_name})`);
            console.log(`Message ID: ${file.message_id}`);
            console.log(`Message user ID: ${file.message_user_id} (${file.message_sender_name})`);
            console.log(`Created: ${file.created_at}`);

            if (file.uploaded_by !== file.message_user_id) {
                console.log('\n⚠️  WARNING: File uploader and message sender DO NOT MATCH!');
                console.log(`   File uploaded_by: ${file.uploaded_by} (${file.uploader_name})`);
                console.log(`   Message user_id: ${file.message_user_id} (${file.message_sender_name})`);
            } else {
                console.log('\n✓ File uploader and message sender match correctly');
            }
        }

        await pool.end();
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

checkAuth();
