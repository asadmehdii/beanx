@echo off
echo 🚀 Starting Railway build process...

REM Install root dependencies and build frontend
echo 📦 Installing root dependencies...
call npm install

echo 🏗️ Building frontend...
call npm run build

REM Check if frontend build was successful
if not exist "dist" (
    echo ❌ Frontend build failed - dist directory not found
    exit /b 1
)

echo ✅ Frontend built successfully in dist/ directory

REM Install server dependencies and build backend
echo 📦 Installing server dependencies...
cd server
call npm install

echo 🏗️ Building server...
call npm run build

REM Check if server build was successful
if not exist "dist" (
    echo ❌ Server build failed - dist directory not found
    exit /b 1
)

echo ✅ Server built successfully in server/dist/ directory

echo 🎉 Railway build completed successfully!
echo 📁 Frontend: ./dist/
echo 📁 Backend: ./server/dist/

