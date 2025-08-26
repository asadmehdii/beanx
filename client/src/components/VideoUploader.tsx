import { useState, useRef, useCallback, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { type Brand } from "@/lib/types";

interface VideoUploaderProps {
  selectedBrand: Brand | null;
  onVideoUploaded: (videoUrl: string, videoId: string) => void;
}

// Interface for AI validation response
interface AIValidationResponse {
  status: 'accepted' | 'rejected' | 'review';
  message: string;
  redirectTo?: string;
  details?: any;
}

export default function VideoUploader({ onVideoUploaded, selectedBrand }: VideoUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [aiReviewing, setAiReviewing] = useState(false);
  const [uploadedVideoId, setUploadedVideoId] = useState<string | null>(null);
  const [aiProgress, setAiProgress] = useState(0);
  const [currentMessage, setCurrentMessage] = useState("");
  const [previousMessage, setPreviousMessage] = useState("");
  const [finalMessage, setFinalMessage] = useState("");
  const [pollingStarted, setPollingStarted] = useState(false);
  const [showParticles, setShowParticles] = useState(false);
  const [fadeTransition, setFadeTransition] = useState(false);
  
  const progressTimersRef = useRef<NodeJS.Timeout[]>([]);
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  // Progress steps configuration with improved messaging
  const progressSteps = [
    { progress: 5, message: "Initializing AI analysis...", delay: 0 },
    { progress: 20, message: "Processing video file...", delay: 1500 },
    { progress: 35, message: "Analyzing key frames...", delay: 3000 },
    { progress: 50, message: "Detecting audio elements...", delay: 4500 },
    { progress: 65, message: "Running final checks...", delay: 6000 },
    { progress: 80, message: "Applying finishing touches...", delay: 7500 },
    { progress: 95, message: "Wrapping things up...", delay: 9000 }
  ];
  
  // Final messages to cycle through after completion
  const finalMessages = [
    "Analysis complete. Redirecting...",
    "Preparing for publish...",
    "Ready to go!"
  ];

  // Clear all timers when component unmounts or on error
  const clearAllTimers = useCallback(() => {
    progressTimersRef.current.forEach(timer => clearTimeout(timer));
    progressTimersRef.current = [];
    
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  // Handle message transitions with fade effect
  useEffect(() => {
    if (currentMessage && currentMessage !== previousMessage) {
      setFadeTransition(true);
      const timer = setTimeout(() => {
        setFadeTransition(false);
      }, 300);
      progressTimersRef.current.push(timer);
      setPreviousMessage(currentMessage);
    }
  }, [currentMessage, previousMessage]);

  // Start the fake progress animation
  const startFakeProgress = useCallback(() => {
    // Enable particle effects
    setShowParticles(true);
    
    progressSteps.forEach(step => {
      const timer = setTimeout(() => {
        setAiProgress(step.progress);
        setCurrentMessage(step.message);
      }, step.delay);
      progressTimersRef.current.push(timer);
    });
  }, []);

  // Cycle through final messages after completion
  const cycleFinalMessages = useCallback(() => {
    let index = 0;
    const interval = setInterval(() => {
      setFinalMessage(finalMessages[index % finalMessages.length]);
      index++;
    }, 1500);
    progressTimersRef.current.push(interval);
    return () => clearInterval(interval);
  }, [finalMessages]);

  // Handle AI validation completion
  const handleValidationComplete = useCallback((response: AIValidationResponse) => {
    // Finish the progress animation
    setAiProgress(100);
    setCurrentMessage("Analysis complete ✓");
    
    // Handle different validation statuses
    switch(response.status) {
      case 'accepted':
        // Show success message
        toast({
          title: "Success",
          description: response.message,
          variant: "default",
        });
        
        // Cycle final messages
        cycleFinalMessages();
        
        // Redirect to the provided URL
        setTimeout(() => {
          if (response.redirectTo) {
            window.location.href = response.redirectTo;
          }
        }, 1500);
        break;
        
      case 'rejected':
        // Show rejection message
        toast({
          title: "Video Rejected",
          description: response.message,
          variant: "destructive",
        });
        
        // Reset the uploader after a delay
        setTimeout(() => {
          setAiReviewing(false);
          setAiProgress(0);
          setShowParticles(false);
          clearAllTimers();
        }, 2000);
        break;
        
      case 'review':
      default:
        // Show review message
        toast({
          title: "Manual Review Required",
          description: response.message,
          variant: "destructive",
        });
        break;
    }
  }, [cycleFinalMessages, toast, clearAllTimers]);

  // Poll backend for video processing status
  const startPolling = useCallback((videoId: string) => {
    if (pollingStarted || !videoId) return;
    
    setPollingStarted(true);
    
    pollingIntervalRef.current = setInterval(async () => {
      try {
        const response = await fetch(`/api/videos/${videoId}/status`);
        
        if (!response.ok) {
          return;
        }
        
        const data = await response.json();
        
        // Check if AI validation is complete
        if (data.aiAnalysisStatus === 'accepted' || 
            data.aiAnalysisStatus === 'rejected' || 
            data.aiAnalysisStatus === 'review') {
          
          // Stop polling
          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current);
            pollingIntervalRef.current = null;
          }
          
          // Handle validation response
          const validationResponse: AIValidationResponse = {
            status: data.aiAnalysisStatus,
            message: data.aiAnalysisStatus === 'accepted' 
              ? '✅ Vidéo acceptée' 
              : data.aiAnalysisStatus === 'rejected'
                ? '❌ Vidéo rejetée'
                : '⚠️ Vidéo en révision manuelle',
            redirectTo: data.aiAnalysisStatus === 'accepted' ? `/publish?videoId=${videoId}` : undefined,
            details: data
          };
          
          if (aiProgress >= 95) {
            handleValidationComplete(validationResponse);
          } else {
            // Accelerate the progress animation
            progressTimersRef.current.forEach(timer => clearTimeout(timer));
            progressTimersRef.current = [];
            
            // Go directly to 95%
            setAiProgress(95);
            setCurrentMessage("Wrapping things up...");
            
            // Then complete after 0.5 second
            setTimeout(() => {
              handleValidationComplete(validationResponse);
            }, 500);
          }
        }
        
        // If processed URL is available (legacy flow)
        else if (data.processedUrl) {
          // Stop polling
          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current);
            pollingIntervalRef.current = null;
          }
          
          if (aiProgress >= 95) {
            // Update UI to 100%
            setAiProgress(100);
            setCurrentMessage("Analysis complete ✓");
            
            // Start cycling final messages
            cycleFinalMessages();
            
            // Redirect after 1.5 seconds
            setTimeout(() => {
              // Inform parent that video is uploaded and processed
              onVideoUploaded(data.processedUrl, videoId);
              
              // Redirect to publish page
              window.location.href = `/publish?videoId=${videoId}`;
            }, 1500);
          } else {
            // Accelerate animation if UI isn't at 95% yet
            progressTimersRef.current.forEach(timer => clearTimeout(timer));
            progressTimersRef.current = [];
            
            // Go directly to 95%
            setAiProgress(95);
            setCurrentMessage("Wrapping things up...");
            
            // Then complete after 0.5 second
            setTimeout(() => {
              setAiProgress(100);
              setCurrentMessage("Analysis complete ✓");
              cycleFinalMessages();
              
              // Redirect after 1.5 seconds
              setTimeout(() => {
                onVideoUploaded(data.processedUrl, videoId);
                window.location.href = `/publish?videoId=${videoId}`;
              }, 1500);
            }, 500);
          }
        }
      } catch (error) {
        // Silent to avoid console pollution
      }
    }, 1500); // Check every 1.5 seconds
  }, [aiProgress, pollingStarted, cycleFinalMessages, onVideoUploaded, clearAllTimers, handleValidationComplete]);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => setIsDragging(false);

  const handleFileSelect = () => fileInputRef.current?.click();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!selectedBrand) {
      toast({ title: "No Campaign Selected", description: "Please select a campaign before uploading.", variant: "destructive" });
      return;
    }
    if (e.target.files?.length) handleFileUpload(e.target.files[0]);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (!selectedBrand) {
      toast({ title: "No Campaign Selected", description: "Please select a campaign before uploading.", variant: "destructive" });
      return;
    }
    if (e.dataTransfer.files?.length) handleFileUpload(e.dataTransfer.files[0]);
  };

  const handleFileUpload = useCallback(async (file: File) => {
    if (!selectedBrand) {
      toast({ title: "No Campaign Selected", description: "Please select a campaign before uploading.", variant: "destructive" });
      return;
    }

    const supportedFormats = ['video/mp4', 'video/quicktime', 'video/x-m4v', 'video/webm'];
    if (!supportedFormats.includes(file.type)) {
      toast({ title: "Unsupported Format", description: "Please upload a supported video format (MP4, MOV, WEBM).", variant: "destructive" });
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      toast({ title: "File Too Large", description: "Maximum file size: 50MB.", variant: "destructive" });
      return;
    }

    setIsUploading(true);
    
    const formData = new FormData();
    formData.append("video", file);

    try {
      const uploadRes = await fetch("/api/video/upload", {
        method: "POST",
        body: formData,
        credentials: "include"
      });

      if (!uploadRes.ok) throw new Error("Upload failed");
      const data = await uploadRes.json();
      const videoId = data.id || data.videoId;

      setUploadedVideoId(videoId);
      setIsUploading(false);
      setAiReviewing(true);
      
      // Start fake progress animation and polling
      startFakeProgress();
      startPolling(videoId);

      // Proceed with overlay 
      const overlayRes = await fetch("/api/video/overlay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          brandId: selectedBrand.id,
          customPositioning: true,
          overlayX: 20,
          overlayY: 20
        })
      });

      if (!overlayRes.ok) {
        throw new Error("Overlay configuration failed");
      }
      
    } catch (err) {
      console.error("Upload error:", err);
      toast({ 
        title: "Upload Failed", 
        description: "An error occurred during upload.", 
        variant: "destructive" 
      });
      setIsUploading(false);
      setAiReviewing(false);
      setAiProgress(0);
      clearAllTimers();
    }
  }, [selectedBrand, toast, clearAllTimers, startFakeProgress, startPolling]);

  const isBusy = isUploading || aiReviewing;

  return (
    <div>
      <div
        className={`upload-zone rounded-xl p-6 text-center cursor-pointer ${
          isDragging 
            ? "border-2 border-dashed border-[#00CFFF] bg-[#00CFFF]/10" 
            : isBusy 
              ? "border-none" 
              : "border-2 border-dashed border-slate-700 hover:border-[#00CFFF] hover:bg-[#00CFFF]/5"
        } transition-all duration-300 bg-gradient-to-br from-slate-900 to-slate-800 backdrop-blur-lg shadow-lg`}
        style={{
          boxShadow: isBusy ? '0 0 15px rgba(0, 207, 255, 0.07)' : 'none'
        }}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={!isBusy ? handleFileSelect : undefined}
      >
        {isUploading && (
          <div className="py-6">
            <div className="flex justify-center mb-6">
              <div className="w-10 h-10 border-2 border-transparent border-t-[#00CFFF] rounded-full animate-spin"
                   style={{ filter: 'drop-shadow(0 0 4px rgba(0, 207, 255, 0.5))' }}></div>
            </div>
            <h3 className="text-lg font-medium text-white mb-2">
              Uploading your video
            </h3>
            <p className="text-[#C6F9FF] text-sm font-light">
              Preparing for AI analysis
              <span className="inline-block ml-1 animate-bounce">.</span>
              <span className="inline-block ml-1 animate-bounce" style={{ animationDelay: "0.2s" }}>.</span>
              <span className="inline-block ml-1 animate-bounce" style={{ animationDelay: "0.4s" }}>.</span>
            </p>
          </div>
        )}
        
        {aiReviewing && (
          <div className="relative py-6 glassmorphism-card" style={{ maxHeight: '380px' }}>
            {/* Background elements */}
            <div className="absolute inset-0 bg-gradient-to-br from-slate-900/95 to-slate-800/95 backdrop-blur-lg rounded-xl"></div>
            
            {/* Animated wave shape at the top */}
            <div className="absolute top-0 left-0 right-0 h-24 overflow-hidden">
              <div className="wave-animation"></div>
            </div>
            
            {/* Subtle floating particles */}
            {showParticles && (
              <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="particles-container">
                  {[...Array(12)].map((_, i) => (
                    <div 
                      key={i}
                      className="absolute w-[1px] h-[1px] rounded-full"
                      style={{
                        backgroundColor: i % 2 === 0 ? '#00CFFF' : '#6EEBFF',
                        top: `${Math.random() * 100}%`,
                        left: `${Math.random() * 100}%`,
                        opacity: Math.random() * 0.3 + 0.1,
                        boxShadow: '0 0 2px rgba(0, 207, 255, 0.6)',
                        animation: `float ${Math.random() * 8 + 6}s infinite ease-in-out`
                      }}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Main content */}
            <div className="relative z-10 px-6 max-w-md mx-auto">
              {/* Message with fade transition - PROMINENT */}
              <div className="min-h-[50px] mb-8 flex items-center justify-center">
                <h3 
                  className={`text-xl font-normal transition-opacity duration-300 ${fadeTransition ? 'opacity-0' : 'opacity-100'}`}
                  style={{ color: '#C6F9FF' }}
                >
                  {currentMessage}
                </h3>
              </div>
              
              {/* Progress bar and percentage - MINIMALIST */}
              <div className="mb-6">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-[#6EEBFF]/70 text-xs tracking-wide">AI ANALYSIS</span>
                  <span className="text-[1.25rem] font-medium text-white">{aiProgress}%</span>
                </div>
                
                <div className="relative w-full h-[6px] overflow-hidden">
                  {/* Progress track */}
                  <div className="w-full h-full bg-slate-800/80 rounded-full overflow-hidden relative">
                    {/* Progress fill with gradient and glow effect */}
                    <div 
                      className="h-full rounded-full relative overflow-hidden"
                      style={{ 
                        width: `${aiProgress}%`,
                        background: "linear-gradient(90deg, #00CFFF, #6EEBFF)",
                        boxShadow: aiProgress > 90 
                          ? "0 0 10px #00CFFF, 0 0 20px #6EEBFF" 
                          : "0 0 8px rgba(0, 207, 255, 0.5)",
                        transition: "all 0.5s ease-out"
                      }}
                    >
                      {/* Shimmer effect */}
                      <div className="absolute inset-0 shimmer-effect"></div>
                    </div>
                    
                    {/* Progress step markers as subtle dots */}
                    <div className="absolute inset-y-0 left-0 flex items-center w-full pointer-events-none">
                      {progressSteps.map((step, i) => (
                        <div 
                          key={i} 
                          className="absolute top-1/2 -translate-y-1/2 w-1 h-1 rounded-full transition-opacity duration-300"
                          style={{ 
                            left: `${step.progress}%`, 
                            backgroundColor: aiProgress >= step.progress ? '#6EEBFF' : 'transparent',
                            opacity: aiProgress >= step.progress ? 0.8 : 0,
                          }}
                        ></div>
                      ))}
                    </div>
                  </div>
                  
                  {/* Pulsing background when progress > 90% */}
                  {aiProgress > 90 && (
                    <div 
                      className="absolute inset-0 -z-10 animate-pulse-slow rounded-full" 
                      style={{
                        backgroundColor: 'rgba(0, 207, 255, 0.1)'
                      }}
                    ></div>
                  )}
                </div>
              </div>
              
              {/* Final message when at 100% */}
              {finalMessage && (
                <p className="text-[#6EEBFF] text-sm font-light animate-shimmer mt-1">
                  {finalMessage}
                </p>
              )}
              
              {/* Powered by tag - minimal and subtle */}
              <p className="text-slate-400 text-xs mt-6 font-light">
                Powered by <span className="text-[#C6F9FF]/70">BeanX AI</span>
              </p>
            </div>
          </div>
        )}
        
        {!isBusy && (
          <div className="py-6">
            <div className="mb-6">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 mx-auto text-[#00CFFF]" fill="none" viewBox="0 0 24 24" stroke="currentColor"
                   style={{ filter: 'drop-shadow(0 0 4px rgba(0, 207, 255, 0.3))' }}>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            </div>
            
            <h3 className="text-xl font-medium mb-2 text-white">
              {isDragging ? "Drop your video here!" : "Drag & drop your video"}
            </h3>
            <p className="text-[#C6F9FF] text-sm mb-3">Or click to browse your files</p>
            <p className="text-xs text-slate-400">Supported formats: MP4, MOV, WEBM (max 50MB)</p>
          </div>
        )}
        
        <input type="file" ref={fileInputRef} className="hidden" accept="video/*" onChange={handleFileChange} />
      </div>
      
      {/* Custom CSS for animations and effects */}
      <style>{`
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        
        .shimmer-effect {
          background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.2), transparent);
          transform: translateX(-100%);
          animation: shimmer 2.5s infinite;
        }
        
        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-10px); }
        }
        
        @keyframes pulse-slow {
          0%, 100% { opacity: 0.2; }
          50% { opacity: 0.5; }
        }
        
        .animate-shimmer {
          background: linear-gradient(90deg, #C6F9FF, #6EEBFF);
          background-size: 200% auto;
          background-clip: text;
          text-fill-color: transparent;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          animation: gradient 2s ease infinite;
        }
        
        @keyframes gradient {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        
        .glassmorphism-card {
          backdrop-filter: blur(10px);
          box-shadow: 0 4px 24px rgba(0, 0, 0, 0.2);
          border-radius: 0.75rem;
        }
        
        @keyframes wave {
          0% { transform: translateX(0) translateY(0) scaleY(1); }
          50% { transform: translateX(-25%) translateY(10px) scaleY(0.8); }
          100% { transform: translateX(-50%) translateY(0) scaleY(1); }
        }
        
        .wave-animation {
          position: absolute;
          top: -50px;
          left: 0;
          width: 200%;
          height: 100px;
          background: linear-gradient(90deg, rgba(0, 207, 255, 0.05), rgba(110, 235, 255, 0.08));
          border-radius: 50%;
          animation: wave 8s linear infinite;
        }
      `}</style>
    </div>
  );
}

