import React, { useState, useRef } from "react";
import { useToast } from "@/hooks/use-toast";
import { type Brand } from "@/lib/types";
import { Upload } from "lucide-react";

interface UploadPanelProps {
  selectedBrand: Brand | null;
  onVideoUploaded: (videoUrl: string, videoId: string) => void;
}

export default function UploadPanel({ onVideoUploaded, selectedBrand }: UploadPanelProps) {
  // Basic states
  const [isDragging, setIsDragging] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'uploading' | 'analyzing' | 'done' | 'error'>('idle');
  const [videoId, setVideoId] = useState<number | null>(null);
  
  // Refs
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const { toast } = useToast();
  
  // Basic UI handlers
  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };
  
  const handleDragLeave = () => setIsDragging(false);
  const handleFileSelect = () => fileInputRef.current?.click();
  
  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    
    if (!selectedBrand) {
      toast({
        title: "No Campaign Selected",
        description: "Please select a campaign before uploading.",
        variant: "destructive"
      });
      return;
    }
    
    if (e.dataTransfer.files?.length) handleFileUpload(e.dataTransfer.files[0]);
  };
  
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!selectedBrand) {
      toast({
        title: "No Campaign Selected",
        description: "Please select a campaign before uploading.",
        variant: "destructive"
      });
      return;
    }
    
    if (e.target.files?.length) handleFileUpload(e.target.files[0]);
  };

  // Main file upload handler
  const handleFileUpload = async (file: File) => {
    if (!selectedBrand) {
      toast({
        title: "No Campaign Selected",
        description: "Please select a campaign before uploading.",
        variant: "destructive"
      });
      return;
    }
    
    // File format validation
    const supportedFormats = ['video/mp4', 'video/quicktime', 'video/x-m4v', 'video/webm'];
    if (!supportedFormats.includes(file.type)) {
      toast({
        title: "Unsupported Video Format",
        description: "Please upload a supported video format (MP4, MOV, WEBM).",
        variant: "destructive"
      });
      return;
    }
    
    // Size validation
    if (file.size > 50 * 1024 * 1024) {
      toast({
        title: "File Too Large",
        description: "Maximum file size: 50MB.",
        variant: "destructive"
      });
      return;
    }
    
    // Reset states
    setUploadStatus('uploading');
    setVideoId(null);
    
    // Prepare form data
    const formData = new FormData();
    formData.append("video", file);
    
    try {
      // 1. UPLOAD VIDEO
      const uploadRes = await fetch("/api/video/upload", {
        method: "POST",
        body: formData,
        credentials: "include"
      });
      
      if (!uploadRes.ok) {
        throw new Error("Upload failed");
      }
      
      // Process response
      const data = await uploadRes.json();
      const id = data.id || data.videoId;
      setVideoId(id);
      
      // Show success notification
      toast({
        title: "Upload Complete",
        description: "Processing your video..."
      });
      
      // 2. START AI ANALYSIS
      setUploadStatus('analyzing');
      
      // 3. CALL OVERLAY API TO START BACKEND PROCESSING
      await fetch("/api/video/overlay", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        credentials: "include",
        body: JSON.stringify({
          brandId: selectedBrand.id,
          customPositioning: true,
          overlayX: 20,
          overlayY: 20
        })
      });
      
      // For now, we're just going to assume the processing is done after a delay
      setTimeout(() => {
        setUploadStatus('done');
        setTimeout(() => {
          window.location.href = `/publish?videoId=${id}`;
        }, 1000);
      }, 5000);
      
    } catch (error) {
      console.error("Upload error:", error);
      
      // Show error
      setUploadStatus('error');
      toast({
        title: "Upload Failed",
        description: "An error occurred during upload.",
        variant: "destructive"
      });
    }
  };

  return (
    <div className="w-full max-w-lg mx-auto relative">
      {/* DROP ZONE */}
      {uploadStatus === 'idle' && (
        <div
          className={`upload-zone rounded-xl p-8 text-center cursor-pointer border-2 border-dashed transition-[opacity,transform,box-shadow] duration-300 will-change-[opacity,transform,box-shadow] bg-gradient-to-br from-slate-800/50 to-slate-900/50 backdrop-blur-sm ${
            isDragging 
              ? "border-blue-400 bg-blue-500/10 scale-105" 
              : "border-slate-600 hover:border-slate-500"
          } hover:shadow-lg hover:shadow-blue-500/20`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={handleFileSelect}
        >
          <div className={`upload-icon mb-4 transition-[opacity,transform] duration-300 will-change-[opacity,transform] ${isDragging ? 'scale-110' : ''}`}>
            <Upload className="h-12 w-12 mx-auto text-blue-400 mb-4" />
          </div>
          <h3 className="text-xl font-semibold text-white mb-2">
            {isDragging ? "Drop your video here!" : "Drag & drop your video"}
          </h3>
          <p className="text-slate-300 text-sm mb-4">Or click to browse your files</p>
          <div className="text-xs text-slate-400 p-2 bg-slate-800 rounded-md inline-block">
            Supported formats: MP4, MOV, WEBM — max 50MB
          </div>
          <input type="file" ref={fileInputRef} className="hidden" accept="video/*" onChange={handleFileChange} />
        </div>
      )}
      
      {/* UPLOADING STATE */}
      {uploadStatus === 'uploading' && (
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <p className="text-center text-white">Uploading video...</p>
        </div>
      )}
      
      {/* ANALYZING STATE - Bare minimum placeholder */}
      {uploadStatus === 'analyzing' && (
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <p className="text-center text-white">Analyzing video...</p>
        </div>
      )}
      
      {/* SUCCESS */}
      {uploadStatus === 'done' && (
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <p className="text-center text-white">Video approved! Redirecting...</p>
        </div>
      )}
      
      {/* ERROR */}
      {uploadStatus === 'error' && (
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <p className="text-center text-white">Upload failed</p>
          <button 
            className="mt-4 w-full px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
            onClick={() => setUploadStatus('idle')}
          >
            Try again
          </button>
        </div>
      )}
    </div>
  );
} 