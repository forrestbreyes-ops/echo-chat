# Echo - Quick Setup Guide

## 🚀 Getting Started in 5 Steps

### Step 1: Install Node.js

**macOS (Recommended - Using Homebrew):**
```bash
# Install Homebrew if you don't have it
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Install Node.js
brew install node
```

**Alternative - Direct Download:**
- Visit https://nodejs.org/
- Download the LTS version
- Run the installer

**Verify Installation:**
```bash
node --version  # Should show v18 or higher
npm --version   # Should show v9 or higher
```

---

### Step 2: Install Project Dependencies

```bash
cd /Users/forrestreyes/Developer/alon-echo
npm install
```

This will install all required packages (~2-3 minutes).

---

### Step 3: Set Up Supabase (Free Database)

1. **Create Account:**
   - Go to https://supabase.com/
   - Click "Start your project"
   - Sign up with GitHub or email

2. **Create Project:**
   - Click "New Project"
   - Choose organization (create one if needed)
   - Project name: `echo-db`
   - Database password: (save this somewhere safe!)
   - Region: Choose closest to you
   - Click "Create new project" (takes ~2 minutes)

3. **Get API Keys:**
   - Once project is ready, go to **Settings** (gear icon) → **API**
   - Copy these three values:
     - **Project URL** (looks like: `https://xxxxx.supabase.co`)
     - **anon public** key (under "Project API keys")
     - **service_role** secret key (click "Reveal" to see it)

4. **Set Up Database:**
   - Go to **SQL Editor** (left sidebar)
   - Click "New query"
   - Open `/Users/forrestreyes/Developer/alon-echo/database/schema.sql`
   - Copy ALL the SQL code
   - Paste into Supabase SQL Editor
   - Click "Run" (bottom right)
   - You should see "Success. No rows returned"

---

### Step 4: Configure Environment Variables

1. **Create environment file:**
```bash
cd /Users/forrestreyes/Developer/alon-echo
cp .env.local.example .env.local
```

2. **Edit the file:**
```bash
# Open in your preferred editor
nano .env.local
# or
code .env.local
# or
open -e .env.local
```

3. **Add your Supabase credentials:**
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key_here
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
JWT_SECRET=your_random_secret_here
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

4. **Generate JWT Secret:**
```bash
# Run this command to generate a secure random key
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
Copy the output and paste it as your `JWT_SECRET`

5. **Save the file** (Ctrl+O in nano, then Ctrl+X to exit)

---

### Step 5: Run Echo!

```bash
npm run dev
```

You should see:
```
▲ Next.js 14.2.15
- Local:        http://localhost:3000
- Ready in 2.5s
```

**Open your browser:** http://localhost:3000

---

## ✅ Testing Your Setup

### 1. Create an Account
- Click "Sign Up"
- Fill in:
  - Full Name: Your Name
  - Email: your@email.com
  - Password: (at least 6 characters)
  - Confirm Password: (same as above)
- Click "Create Account"
- You should see "Account created successfully!"

### 2. Sign In
- Enter your email and password
- Click "Sign In"
- You should be redirected to the dashboard

### 3. Send a Message
- You'll see the #general channel selected
- Type a message in the input box at the bottom
- Press Enter or click Send
- Your message should appear!

---

## 🎉 Success!

You now have Echo running! Here's what you can do:

- ✅ Create multiple accounts (open incognito window)
- ✅ Send messages in channels
- ✅ View permanent message history
- ✅ Secure authentication with password protection

---

## 🐛 Troubleshooting

### "npm: command not found"
- Node.js isn't installed. Go back to Step 1.

### "Error: Invalid Supabase credentials"
- Check your `.env.local` file
- Make sure you copied the keys correctly from Supabase
- Restart the dev server: Stop (Ctrl+C) and run `npm run dev` again

### "Database error" or "Table does not exist"
- Go back to Supabase SQL Editor
- Make sure you ran the entire `schema.sql` file
- Check for any error messages in the SQL Editor

### Port 3000 already in use
- Another app is using port 3000
- Stop the other app, or run on a different port:
```bash
PORT=3001 npm run dev
```

### Can't create account / Login fails
- Open browser console (F12) and check for errors
- Verify Supabase project is active (not paused)
- Check that `.env.local` has correct values

---

## 📚 Next Steps

Once everything is working, you can:

1. **Invite team members** - Share the URL and have them create accounts
2. **Customize** - Edit the code to add features you need
3. **Deploy** - Follow the deployment guide in README.md
4. **Add features** - Real-time messaging, file uploads, etc.

---

## 🆘 Need Help?

If you're stuck:
1. Check the main README.md for detailed documentation
2. Review the error messages carefully
3. Make sure all steps were completed in order
4. Verify Node.js version is 18 or higher

---

**Built with ❤️ - Enjoy using Echo!**
