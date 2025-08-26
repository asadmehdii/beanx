import { Router, Request, Response } from 'express';
import { KycVerificationService } from '../kyc/verification.js';
import { isAuthenticated } from '../auth.js';
import { isAdminAuthenticated, hasAdminRole } from '../admin-auth.js';
import { z } from 'zod';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

const router = Router();

// Set up multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = path.join(process.cwd(), 'uploads', 'temp');
    // Ensure the directory exists
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'kyc-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // Limit file size to 10MB
  },
  fileFilter: function (req, file, cb) {
    // Accept images, PDFs, etc.
    const allowedTypes = /jpeg|jpg|png|gif|pdf/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (extname && mimetype) {
      return cb(null, true);
    } else {
      cb(new Error('Only image and PDF files are allowed!'));
    }
  }
});

// Initialize KYC service
KycVerificationService.initialize();

// Get KYC status for the current user
router.get('/status', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;
    const status = await KycVerificationService.getUserKycStatus(userId);
    res.json(status);
  } catch (error) {
    console.error('Error fetching KYC status:', error);
    res.status(500).json({ error: 'Failed to fetch KYC status' });
  }
});

// Submit a KYC document
router.post('/submit', isAuthenticated, upload.single('document'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No document file uploaded' });
    }

    const schema = z.object({
      documentType: z.string().min(3, 'Document type is required')
    });

    const result = schema.safeParse(req.body);
    if (!result.success) {
      // Clean up the uploaded file
      if (req.file && req.file.path) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(400).json({ error: result.error.errors[0].message });
    }

    const { documentType } = result.data;
    const userId = req.user!.id;
    const filePath = req.file.path;

    const submitResult = await KycVerificationService.submitKycDocument(
      userId,
      documentType,
      filePath
    );

    // Clean up the temp file after it's been processed and moved
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    res.status(201).json({
      success: true,
      documentId: submitResult.documentId,
      message: 'Document submitted successfully. Your KYC status is now pending verification.'
    });
  } catch (error) {
    console.error('Error submitting KYC document:', error);
    // Clean up the uploaded file if there's an error
    if (req.file && req.file.path) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ error: 'Failed to submit KYC document' });
  }
});

// --- Admin Routes ---

// Get pending KYC verifications (admin only)
router.get('/admin/pending', isAdminAuthenticated, async (req: Request, res: Response) => {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
    const offset = req.query.offset ? parseInt(req.query.offset as string) : 0;

    const pendingVerifications = await KycVerificationService.getPendingKycVerifications(limit, offset);
    res.json(pendingVerifications);
  } catch (error) {
    console.error('Error fetching pending KYC verifications:', error);
    res.status(500).json({ error: 'Failed to fetch pending KYC verifications' });
  }
});

// Get KYC details for a specific user (admin only)
router.get('/admin/user/:userId', isAdminAuthenticated, async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.userId);
    const status = await KycVerificationService.getUserKycStatus(userId);
    res.json(status);
  } catch (error) {
    console.error('Error fetching user KYC details:', error);
    res.status(500).json({ error: 'Failed to fetch user KYC details' });
  }
});

// Approve a KYC document (admin only)
router.post('/admin/approve/:documentId', isAdminAuthenticated, async (req: Request, res: Response) => {
  try {
    const documentId = parseInt(req.params.documentId);
    const adminId = req.admin!.id;

    const success = await KycVerificationService.approveKycDocument(documentId, adminId);
    
    if (success) {
      res.json({ success: true, message: 'Document approved successfully' });
    } else {
      res.status(404).json({ error: 'Document not found' });
    }
  } catch (error) {
    console.error('Error approving KYC document:', error);
    res.status(500).json({ error: 'Failed to approve KYC document' });
  }
});

// Reject a KYC document (admin only)
router.post('/admin/reject/:documentId', isAdminAuthenticated, async (req: Request, res: Response) => {
  try {
    const schema = z.object({
      reason: z.string().min(5, 'Rejection reason is required')
    });

    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ error: result.error.errors[0].message });
    }

    const { reason } = result.data;
    const documentId = parseInt(req.params.documentId);
    const adminId = req.admin!.id;

    const success = await KycVerificationService.rejectKycDocument(documentId, adminId, reason);
    
    if (success) {
      res.json({ success: true, message: 'Document rejected successfully' });
    } else {
      res.status(404).json({ error: 'Document not found' });
    }
  } catch (error) {
    console.error('Error rejecting KYC document:', error);
    res.status(500).json({ error: 'Failed to reject KYC document' });
  }
});

// Delete a KYC document (admin only, for special cases)
router.delete('/admin/document/:documentId', isAdminAuthenticated, hasAdminRole(['owner']), async (req: Request, res: Response) => {
  try {
    const documentId = parseInt(req.params.documentId);
    const success = await KycVerificationService.deleteKycDocument(documentId);
    
    if (success) {
      res.json({ success: true, message: 'Document deleted successfully' });
    } else {
      res.status(404).json({ error: 'Document not found' });
    }
  } catch (error) {
    console.error('Error deleting KYC document:', error);
    res.status(500).json({ error: 'Failed to delete KYC document' });
  }
});

export default router;