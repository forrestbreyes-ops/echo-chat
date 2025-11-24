#!/bin/bash

# Echo Setup Script
# This script helps you set up Echo quickly

echo "🎵 Echo Setup Script"
echo "===================="
echo ""

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed"
    echo ""
    echo "Please install Node.js first:"
    echo "  macOS: brew install node"
    echo "  Or visit: https://nodejs.org/"
    echo ""
    exit 1
fi

echo "✅ Node.js detected: $(node --version)"
echo "✅ npm detected: $(npm --version)"
echo ""

# Check if .env.local exists
if [ ! -f ".env.local" ]; then
    echo "⚠️  .env.local not found"
    echo "Creating from template..."
    cp .env.local.example .env.local
    echo "✅ Created .env.local"
    echo ""
    echo "⚠️  IMPORTANT: You need to edit .env.local with your Supabase credentials!"
    echo "   1. Go to https://supabase.com/"
    echo "   2. Create a project"
    echo "   3. Get your API keys from Settings → API"
    echo "   4. Edit .env.local with your credentials"
    echo ""
    read -p "Press Enter when you've updated .env.local..."
else
    echo "✅ .env.local exists"
fi

echo ""
echo "📦 Installing dependencies..."
npm install

if [ $? -eq 0 ]; then
    echo "✅ Dependencies installed successfully!"
    echo ""
    echo "🎉 Setup complete!"
    echo ""
    echo "Next steps:"
    echo "  1. Make sure you've set up Supabase (see SETUP.md)"
    echo "  2. Run the database schema in Supabase SQL Editor"
    echo "  3. Start the dev server: npm run dev"
    echo "  4. Open http://localhost:3000"
    echo ""
    echo "Happy coding! 🚀"
else
    echo "❌ Failed to install dependencies"
    echo "Please check the error messages above"
    exit 1
fi
