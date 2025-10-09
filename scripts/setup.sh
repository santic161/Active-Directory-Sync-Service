#!/bin/bash

# Notion to GitHub Sync Service Setup Script
# This script helps set up the sync service environment

set -e

echo "🚀 Setting up Notion to GitHub Sync Service..."

# Check if Node.js is installed
# if ! command -v node &> /dev/null; then
#     echo "❌ Node.js is not installed. Please install Node.js 18+ first."
#     exit 1
# fi

# # Check Node.js version
# NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
# if [ "$NODE_VERSION" -lt 18 ]; then
#     echo "❌ Node.js version 18+ is required. Current version: $(node -v)"
#     exit 1
# fi

# echo "✅ Node.js $(node -v) detected"

# # Check if npm is installed
# if ! command -v npm &> /dev/null; then
#     echo "❌ npm is not installed. Please install npm first."
#     exit 1
# fi

# echo "✅ npm $(npm -v) detected"

# Create necessary directories
echo "📁 Creating directories..."
mkdir -p logs
mkdir -p templates

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Copy environment file if it doesn't exist
if [ ! -f .env ]; then
    echo "📋 Creating .env file from template..."
    cp env.example .env
    echo "⚠️  Please edit .env file with your actual credentials"
else
    echo "✅ .env file already exists"
fi

# Set up Docker (optional)
if command -v docker &> /dev/null; then
    echo "🐳 Docker detected"
    if command -v docker-compose &> /dev/null; then
        echo "✅ Docker Compose detected"
        echo "💡 You can run 'docker-compose up -d' to start the service"
    else
        echo "⚠️  Docker Compose not found. Install it for easier deployment."
    fi
else
    echo "⚠️  Docker not detected. You can still run the service with 'npm start'"
fi

# Set permissions for logs directory
chmod 755 logs

echo ""
echo "🎉 Setup completed successfully!"
echo ""
echo "Next steps:"
echo "1. Edit .env file with your Notion and GitHub credentials"
echo "2. Test the connection: npm run test:connection"
echo "3. Run a dry sync: npm run dry-run"
echo "4. Start the service: npm start"
echo ""
echo "For Docker deployment:"
echo "1. Edit .env file"
echo "2. Run: docker-compose up -d"
echo ""
echo "📚 See README.md for detailed documentation"
