# Railway Deployment Guide for BeanX Backend

## Quick Deploy Steps

1. **Connect Repository to Railway**
   - Go to Railway.app and create a new project
   - Connect your GitHub repository: `Scapty/beanxOFF1`
   - Select the `main` branch

2. **Configure Build Settings**
   - Root Directory: `server`
   - Build Command: `npm run build`
   - Start Command: `npm run start:prod`

3. **Environment Variables Required**
   ```
   NODE_ENV=production
   PORT=${{ PORT }}
   DATABASE_URL=your_postgresql_url
   SESSION_SECRET=your_strong_random_string_here
   
   # AWS S3 Configuration
   AWS_ACCESS_KEY_ID=your_aws_access_key
   AWS_SECRET_ACCESS_KEY=your_aws_secret_key
   AWS_REGION=your_aws_region
   AWS_S3_BUCKET=your_s3_bucket_name
   
   # Stripe Configuration
   STRIPE_SECRET_KEY=your_stripe_secret_key
   STRIPE_PUBLISHABLE_KEY=your_stripe_publishable_key
   STRIPE_WEBHOOK_SECRET=your_stripe_webhook_secret
   STRIPE_REFRESH_URL=https://your-domain.railway.app/api/auth/stripe/refresh
   STRIPE_RETURN_URL=https://your-domain.railway.app/api/auth/stripe/return
   
   # OAuth Configuration
   GOOGLE_CLIENT_ID=your_google_client_id
   GOOGLE_CLIENT_SECRET=your_google_client_secret
   GOOGLE_REDIRECT_URI=https://your-domain.railway.app/api/auth/google/callback
   
   # Optional Services
   OPENAI_API_KEY=your_openai_api_key
   GOOGLE_CLOUD_PROJECT_ID=your_gcp_project_id
   ```

4. **Database Setup**
   - Create a PostgreSQL database on Railway or external provider (Neon, Supabase, etc.)
   - Run database migrations if needed
   - Ensure connection string is properly formatted

5. **Health Check**
   - Once deployed, verify: `https://your-app.railway.app/healthz`
   - Should return server status and database connectivity

## Build Commands Summary
- **Install**: `npm install`
- **Build**: `npm run build`
- **Start**: `npm run start:prod`
- **Health Check**: `GET /healthz`

## File Structure
```
server/
├── dist/           # Compiled TypeScript output
├── package.json    # Dependencies and scripts
├── tsconfig.json   # TypeScript configuration
├── index.ts        # Main application entry point
└── ...             # Other source files
```

## Troubleshooting
1. **Build Fails**: Check TypeScript compilation with `npm run check`
2. **Server Won't Start**: Verify environment variables are set
3. **Database Issues**: Check DATABASE_URL format and connectivity
4. **Memory Issues**: Railway provides sufficient memory for Node.js apps

## Important Notes
- The app listens on `0.0.0.0:$PORT` for Railway compatibility
- All file uploads and static serving has been disabled for Railway deployment
- Health endpoint available at `/healthz` for monitoring
- Session storage configured for PostgreSQL