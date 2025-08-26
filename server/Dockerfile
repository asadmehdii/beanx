# syntax=docker/dockerfile:1
FROM node:20-bullseye

# Install ffmpeg
RUN apt-get update && apt-get install -y ffmpeg && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy only the backend (server) directory
COPY . /app

# Use only backend dependencies
RUN npm ci

# Build TypeScript
RUN npm run build

# Expose port
EXPOSE 5001

# Start API only
ENV NODE_ENV=production
CMD ["npm", "run", "start"] 