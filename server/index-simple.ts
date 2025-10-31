import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { registerRoutes } from "./routes.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Make it async to handle registerRoutes
(async () => {
  const app = express();

  // CORS configuration
  const corsOptions = {
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      const allowedOrigins = [
        'https://beanx.io',
        'https://www.beanx.io'
      ];
      
      if (!origin) {
        console.log('CORS: Allowing request with no origin');
        callback(null, true);
        return;
      }
      
      if (allowedOrigins.includes(origin)) {
        console.log('CORS: Allowing request from allowed origin:', origin);
        callback(null, true);
      } else {
        console.log('CORS: Blocking request from origin:', origin);
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
  };

  app.use(cors(corsOptions));
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // FIXED: Multiple potential static paths to try
  const possibleStaticPaths = [
    path.join(__dirname, '../../client'),  // if client is built to /client
    path.join(__dirname, '../client'),     // if client is one level up
    path.join(process.cwd(), 'client'),    // if client is in project root
    path.join(process.cwd(), 'dist/client'), // if client is in dist/client
  ];

  let staticPath = possibleStaticPaths[0]; // default

  // Find the correct static path
  const fs = await import('fs');
  for (const testPath of possibleStaticPaths) {
    if (fs.existsSync(testPath) && fs.existsSync(path.join(testPath, 'index.html'))) {
      staticPath = testPath;
      break;
    }
  }

  console.log('🔍 Serving static files from:', staticPath);
  console.log('📂 Index.html exists:', fs.existsSync(path.join(staticPath, 'index.html')));

  // Upload files
  const uploadsPath = path.join(__dirname, '../uploads');
  app.use('/uploads', express.static(uploadsPath));
  console.log('📂 Serving /uploads from:', uploadsPath);

  // API routes MUST come first - register them
  console.log('🔄 Registering API routes...');
  await registerRoutes(app);
  console.log('✅ API routes registered successfully');

  // Serve static files from the built frontend
  app.use(express.static(staticPath));

  // Health check route (add this if missing)
  app.get('/api/health', (req, res) => {
    res.json({ 
      status: 'healthy', 
      timestamp: new Date().toISOString(),
      staticPath: staticPath 
    });
  });

  // Catch-all route for React Router (MUST BE LAST)
  app.get('*', (req, res) => {
    const indexPath = path.join(staticPath, 'index.html');
    console.log('📄 Serving index.html for route:', req.path, 'from:', indexPath);
    
    if (fs.existsSync(indexPath)) {
      res.sendFile(indexPath);
    } else {
      console.error('❌ index.html not found at:', indexPath);
      res.status(404).send('Frontend not found - index.html missing');
    }
  });

  // Start server
  const PORT = Number(process.env.PORT) || 8080;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`✅ Listening on http://0.0.0.0:${PORT}`);
    console.log(`📚 Health check: http://0.0.0.0:${PORT}/api/health`);
    console.log(`🔒 CORS configured with allowed origins: ${corsOptions.origin}`);
  });

})().catch(console.error);