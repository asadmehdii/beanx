#!/bin/bash

echo "🚀 Starting Railway build process..."

# Install root dependencies and build frontend
echo "📦 Installing root dependencies..."
npm install

echo "🏗️ Building frontend..."
npm run build

# Check if frontend build was successful
if [ ! -d "dist" ]; then
    echo "❌ Frontend build failed - dist directory not found"
    exit 1
fi

echo "✅ Frontend built successfully in dist/ directory"

# Install server dependencies and build backend
echo "📦 Installing server dependencies..."
cd server
npm install

echo "🏗️ Building server..."
npm run build

# Check if server build was successful
if [ ! -d "dist" ]; then
    echo "❌ Server build failed - dist directory not found"
    exit 1
fi

echo "✅ Server built successfully in server/dist/ directory"

echo "🎉 Railway build completed successfully!"
echo "📁 Frontend: ./dist/"
echo "📁 Backend: ./server/dist/"

