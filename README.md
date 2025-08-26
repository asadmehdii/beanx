# BeanX - Video Clip Monetization Platform

## Railway Deployment Guide

### Prerequisites
- A Railway account
- A PostgreSQL database (can be created on Railway)
- AWS S3 bucket for file storage
- Google Cloud credentials for AI services (Speech-to-Text, Vision, Gemini)

### Environment Variables
Make sure to set these environment variables in your Railway project:

```
# Database
DATABASE_URL=postgres://user:password@host:port/database

# Session
SESSION_SECRET=your-strong-secret-key-here

# CORS
CORS_ORIGIN=https://your-frontend-domain.com

# AWS S3 (for file storage)
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
AWS_REGION=us-east-1
AWS_BUCKET_NAME=your-bucket-name

# Google Cloud (for AI services)
GOOGLE_APPLICATION_CREDENTIALS=./credentials/google-credentials.json
GEMINI_API_KEY=your-gemini-api-key

# Other
NODE_ENV=production
```

### Deployment Steps

1. Link your GitHub repository to Railway
2. Create a new service from your repository
3. Add a PostgreSQL database to your project
4. Set all required environment variables
5. Deploy!

Railway will automatically:
- Install dependencies
- Run the build script
- Start the server
- Monitor the health endpoint

## Local Development

### Setup

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

### Database

```bash
# Push schema changes to database
npm run db:push
```

## Video Validation Pipeline

The platform includes an advanced AI-based video validation pipeline to check if uploaded videos match brand criteria (e.g., beauty content for L'Oréal). The pipeline uses:

1. **Google Speech-to-Text API** - Transcribes audio to search for beauty-related keywords
2. **Google Vision API** - Analyzes video frames for beauty content
3. **Google Gemini 1.5 Pro** - Provides advanced analysis when Vision API results are uncertain

### Configuration

Create a `.env` file with the following settings for the validation pipeline:

```
# Vision API confidence thresholds (0-1)
VISION_CONFIDENCE_THRESHOLD=0.85 
VISION_LOW_CONFIDENCE_THRESHOLD=0.7

# Set to true to keep extracted frames for auditing
KEEP_FRAMES_FOR_AUDIT=false  

# Google API credentials
GEMINI_API_KEY=your_gemini_api_key
GOOGLE_CLOUD_KEY_FILE=./credentials/google-cloud-key.json
```

### Testing the Validation Pipeline

To test the video validation pipeline:

```bash
npm run tsx scripts/test-vision-validation.ts path/to/your/video.mp4
```

### How the Pipeline Works

1. **Step 1: Speech Analysis**
   - Transcribes video audio and searches for beauty-related keywords
   - If numerous specific keywords are found (≥3), approves video immediately

2. **Step 2: Vision API Analysis**
   - Extracts 3 frames from different parts of the video
   - Analyzes frames for beauty-related content while filtering out generic facial features
   - Uses both Label Detection and Web Detection for accuracy
   - **Vision Acceptance Shortcut**: If any frame has high-confidence beauty content (≥85%), immediately accepts the video
   - **Vision Rejection Shortcut**: If all frames have high-confidence non-beauty content (≥85%), immediately rejects the video

3. **Step 3: Gemini Analysis (only when needed)**
   - Only used for frames where Vision API results are uncertain (confidence <85%)
   - Skipped entirely if Vision API made high-confidence decisions on all frames
   - Provides deeper contextual understanding of visual content
   - Follows existing logic of "stop on first Gemini 'Yes'" for performance

The system has been optimized to:
- Filter out generic facial features (expressions, facial hair, etc.)
- Only use costly Gemini API when truly needed
- Exit early when a confident match is found
- Provide detailed explanations for validation decisions

### Beauty Content Definition

Beauty content specifically includes:
- Makeup application or tutorials
- Visible beauty products or packaging
- Skincare routines or application
- Professional makeup artistry
- Beauty transformation processes
