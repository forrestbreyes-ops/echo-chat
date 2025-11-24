# 🚀 Quick Start - Running Echo Locally

## Step 1: Install Node.js

Since Node.js isn't installed yet, here's how to get it:

### Option A: Using Homebrew (Recommended)

```bash
# Install Homebrew if you don't have it
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Install Node.js
brew install node
```

### Option B: Direct Download

1. Visit https://nodejs.org/
2. Download the **LTS version** (recommended)
3. Run the installer
4. Follow the installation wizard

### Verify Installation

```bash
node --version   # Should show v18 or higher
npm --version    # Should show v9 or higher
```

---

## Step 2: Install Dependencies

Once Node.js is installed:

```bash
cd /Users/forrestreyes/Developer/alon-echo
npm install
```

This will take 2-3 minutes to install all packages.

---

## Step 3: Set Up Database (Supabase)

### Create Supabase Account

1. Go to https://supabase.com/
2. Click "Start your project"
3. Sign up (free)

### Create Project

1. Click "New Project"
2. Name: `echo-db`
3. Choose a database password (save it!)
4. Select region closest to you
5. Click "Create new project" (takes ~2 minutes)

### Get API Keys

1. Go to **Settings** → **API**
2. Copy these values:
   - **Project URL**
   - **anon public** key
   - **service_role** secret key

### Run Database Schema

1. Go to **SQL Editor** (left sidebar)
2. Click "New query"
3. Copy all content from `/Users/forrestreyes/Developer/alon-echo/database/schema.sql`
4. Paste into SQL Editor
5. Click "Run"

---

## Step 4: Configure Environment

```bash
# Create .env.local file
cp .env.local.example .env.local

# Edit .env.local (use nano, vim, or any text editor)
nano .env.local
```

Add your Supabase credentials:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key_here
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
JWT_SECRET=your_random_secret_here
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

**Generate JWT Secret:**
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## Step 5: Run Echo! 🎉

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

## 🎨 New Theme Applied!

Echo now features a beautiful light theme matching your Alon platform:

✨ **Purple-to-cyan gradient** background  
✨ **Clean white** cards and forms  
✨ **Bright blue** (#0066FF) primary buttons  
✨ **Modern glassmorphism** effects  
✨ **Light, professional** aesthetic  

---

## 📱 Test It Out

1. **Visit** http://localhost:3000
2. **Click "Sign Up"**
3. **Create an account**
4. **Login**
5. **Send a message** in #general

---

## 🐛 Troubleshooting

**"npm: command not found"**
→ Node.js isn't installed. Go back to Step 1.

**"Port 3000 already in use"**
→ Run on different port: `PORT=3001 npm run dev`

**"Database error"**
→ Make sure you ran the schema.sql in Supabase SQL Editor

---

**Enjoy Echo! 🎵**
