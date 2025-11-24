# Echo - Team Communication Platform

A modern, secure team communication platform with permanent message history and unlimited file storage.

![Echo](https://img.shields.io/badge/Echo-Team%20Communication-purple)
![Next.js](https://img.shields.io/badge/Next.js-14-black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-green)

## Features

✨ **Permanent Message History** - Never lose a conversation  
🔒 **Secure Authentication** - Bcrypt password hashing + JWT tokens  
💬 **Real-Time Messaging** - Instant message delivery  
📁 **Unlimited File Storage** - Store all your files securely  
🎨 **Beautiful UI** - Modern glassmorphism design  
👥 **Channels & DMs** - Organize team communication  
🤖 **AI Assistant Thread** - Personal summaries and reminders  
🔍 **Full-Text Search** - Find any message instantly  

## Tech Stack

- **Frontend**: Next.js 14, React, TypeScript, TailwindCSS
- **Backend**: Next.js API Routes
- **Database**: Supabase (PostgreSQL)
- **Authentication**: JWT + bcrypt
- **Real-Time**: Socket.io (coming soon)
- **Deployment**: Vercel + Supabase

## Prerequisites

Before you begin, ensure you have:

- **Node.js** 18+ installed ([Download here](https://nodejs.org/))
- **npm** or **yarn** package manager
- A **Supabase** account ([Sign up free](https://supabase.com/))

## Installation

### 1. Install Node.js

If you don't have Node.js installed:

**macOS (using Homebrew):**
```bash
brew install node
```

**Or download from:** https://nodejs.org/

Verify installation:
```bash
node --version
npm --version
```

### 2. Install Dependencies

Navigate to the project directory and install packages:

```bash
cd /Users/forrestreyes/Developer/alon-echo
npm install
```

### 3. Set Up Supabase

1. Go to [supabase.com](https://supabase.com/) and create a free account
2. Create a new project
3. Go to **Settings** → **API** and copy:
   - Project URL
   - `anon` public key
   - `service_role` secret key

4. Go to **SQL Editor** and run the database schema:
   - Copy the contents of `database/schema.sql`
   - Paste and execute in the SQL Editor

### 4. Configure Environment Variables

Create a `.env.local` file in the project root:

```bash
cp .env.local.example .env.local
```

Edit `.env.local` and add your Supabase credentials:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key_here
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
JWT_SECRET=your_random_secret_key_here
NEXT_PUBLIC_APP_URL=http://localhost:3000
# Optional: enable hosted AI summaries
OPENAI_API_KEY=your_openai_key
OPENAI_MODEL=gpt-4o-mini
OPENAI_BASE_URL=https://api.openai.com/v1
```

**Generate a secure JWT_SECRET:**
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 5. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Usage

### Creating an Account

1. Navigate to http://localhost:3000
2. Click **Sign Up**
3. Enter your details:
   - Full Name
   - Email
   - Password (min 6 characters)
4. Click **Create Account**
5. You'll be redirected to login

### Logging In

1. Go to http://localhost:3000/login
2. Enter your email and password
3. Click **Sign In**
4. You'll be redirected to the dashboard

### Using the Dashboard

- **Channels**: Click on a channel in the sidebar to view messages
- **Send Messages**: Type in the message box and press Enter or click Send
- **Logout**: Click the logout icon in the bottom left

### AI Assistant Thread

- Select **Echo AI Assistant** at the top of the Direct Messages list to open your private AI companion thread.
- Ask free-form questions like “What did I promise to finish?” and the assistant searches recent conversations for relevant context.
- Click **Summarize #general** to receive an automated digest of the last 24 hours, complete with inferred action items.
- The assistant stores its conversation history in the `ai_assistant_messages` table so you can reference prior summaries at any time.
- By default the assistant uses a lightweight on-device heuristic summarizer. Provide `OPENAI_API_KEY`, `OPENAI_MODEL`, and (optionally) `OPENAI_BASE_URL` environment variables to let it call your hosted LLM inside `lib/ai.ts` for richer responses.

## Project Structure

```
alon-echo/
├── app/
│   ├── api/
│   │   └── auth/          # Authentication API routes
│   │       ├── signup/
│   │       ├── login/
│   │       ├── logout/
│   │       └── me/
│   ├── dashboard/         # Main chat interface
│   ├── login/            # Login page
│   ├── signup/           # Signup page
│   ├── globals.css       # Global styles
│   ├── layout.tsx        # Root layout
│   └── page.tsx          # Landing page
├── database/
│   └── schema.sql        # Database schema
├── lib/
│   ├── auth.ts           # Authentication utilities
│   └── supabase.ts       # Supabase client
├── middleware.ts         # Route protection
├── package.json
├── tsconfig.json
└── tailwind.config.ts
```

## Security Features

- ✅ **Password Hashing**: Bcrypt with 10 rounds
- ✅ **JWT Tokens**: Secure session management
- ✅ **HTTP-Only Cookies**: Prevents XSS attacks
- ✅ **Protected Routes**: Middleware authentication
- ✅ **Row Level Security**: Database-level access control
- ✅ **Input Validation**: Client and server-side validation

## Database Schema

The application uses the following tables:

- **users**: User accounts and profiles
- **channels**: Communication channels
- **channel_members**: Channel membership
- **messages**: Channel messages
- **direct_messages**: Private messages
- **files**: File uploads
- **ai_assistant_messages**: Chat history for the AI assistant thread

See `database/schema.sql` for the complete schema.

## Deployment

### Deploy to Vercel

1. Push your code to GitHub
2. Go to [vercel.com](https://vercel.com/)
3. Import your repository
4. Add environment variables from `.env.local`
5. Deploy!

Your Supabase database is already hosted, so you only need to deploy the Next.js app.

## Troubleshooting

### "Command not found: npm"

Install Node.js first (see Installation section).

### "Invalid Supabase credentials"

1. Double-check your `.env.local` file
2. Ensure you copied the correct keys from Supabase
3. Restart the development server after changing env variables

### "Database error"

1. Make sure you ran the `database/schema.sql` in Supabase SQL Editor
2. Check that Row Level Security policies are enabled
3. Verify your Supabase project is active

### "Cannot connect to database"

1. Check your internet connection
2. Verify Supabase project URL is correct
3. Ensure Supabase project is not paused (free tier)

## Future Enhancements

- [ ] Real-time messaging with Socket.io
- [ ] File upload functionality
- [ ] Threaded conversations
- [ ] User presence indicators
- [ ] Typing indicators
- [ ] Message reactions
- [ ] Search functionality
- [ ] User profiles and settings
- [ ] Channel creation and management
- [ ] Direct messaging
- [ ] Mobile responsive design improvements
- [ ] Dark/light theme toggle
- [ ] Notifications

## Contributing

This is a private team communication tool. For questions or issues, contact the development team.

## License

Proprietary - All rights reserved

---

**Built with ❤️ for teams that value their data**
