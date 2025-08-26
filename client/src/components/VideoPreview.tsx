import { useRef, useState, useEffect } from "react";
import { Position } from "@/lib/types";

interface VideoPreviewProps {
  videoSrc: string;
  processedVideoSrc?: string; // URL to video with embedded overlay
  overlayImageSrc?: string;
  position: Position;
  onCustomPositionChange?: (x: number, y: number) => void;
  allowDrag?: boolean; // Makes overlay draggable (now true by default)
}

export default function VideoPreview({ 
  videoSrc, 
  processedVideoSrc,
  overlayImageSrc,
  position,
  onCustomPositionChange,
  allowDrag = true // Always allow dragging by default now
}: VideoPreviewProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLImageElement>(null);
  const fullscreenRef = useRef<HTMLDivElement>(null);
  
  const [isDragging, setIsDragging] = useState(false);
  // Initialize with default position values
  const [customPosition, setCustomPosition] = useState<{x: number, y: number}>({x: 20, y: 20});
  
  // Initialize position from props if available
  useEffect(() => {
    if (videoSrc && overlayImageSrc) {
      // Call the callback to ensure parent components have the position values
      if (onCustomPositionChange) {
        onCustomPositionChange(customPosition.x, customPosition.y);
      }
    }
  }, [videoSrc, overlayImageSrc, customPosition, onCustomPositionChange]);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Handle fullscreen changes to ensure overlay remains visible
  useEffect(() => {
    const handleFullscreenChange = () => {
      const fullscreenActive = !!document.fullscreenElement;
      console.log("Fullscreen state changed:", fullscreenActive ? "entered" : "exited");
      setIsFullscreen(fullscreenActive);
      
      // Make sure overlay is visible in fullscreen mode
      if (overlayRef.current) {
        // Ensure overlay stays visible in fullscreen mode
        overlayRef.current.style.display = "block";
        
        // Log to verify overlay visibility
        console.log("Overlay visibility in fullscreen:", overlayRef.current.style.display);
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Mouse event handlers for drag-and-drop functionality
  const handleMouseDown = (e: React.MouseEvent) => {
    if (!overlayImageSrc || !allowDrag || processedVideoSrc) return;
    console.log("Started dragging overlay");

    e.preventDefault();
    setIsDragging(true);

    if (overlayRef.current) {
      const rect = overlayRef.current.getBoundingClientRect();
      const offsetX = e.clientX - rect.left;
      const offsetY = e.clientY - rect.top;

      overlayRef.current.dataset.offsetX = offsetX.toString();
      overlayRef.current.dataset.offsetY = offsetY.toString();
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !overlayRef.current || !containerRef.current || processedVideoSrc) return;

    e.preventDefault();

    const containerRect = containerRef.current.getBoundingClientRect();
    const offsetX = Number(overlayRef.current.dataset.offsetX || 0);
    const offsetY = Number(overlayRef.current.dataset.offsetY || 0);

    let x = e.clientX - containerRect.left - offsetX;
    let y = e.clientY - containerRect.top - offsetY;

    // Fixed width of 120px as per requirements
    const overlayWidth = 120; 
    const overlayHeight = overlayRef.current.offsetHeight;

    // Ensure overlay stays within container bounds
    x = Math.max(0, Math.min(x, containerRect.width - overlayWidth));
    y = Math.max(0, Math.min(y, containerRect.height - overlayHeight));

    setCustomPosition({ x, y });

    if (onCustomPositionChange) {
      onCustomPositionChange(x, y);
    }

    // Log for debugging
    console.log("Overlay position updated:", { x, y });
  };

  const handleMouseUp = () => {
    if (isDragging && !processedVideoSrc) {
      console.log("Finished dragging overlay");
      setIsDragging(false);
    }
  };

  // Style for fullscreen container to ensure video fits properly
  const fullscreenContainerStyle = {
    width: '100%',
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#000',
  };

  return (
    <div 
      ref={fullscreenRef}
      style={isFullscreen ? fullscreenContainerStyle : undefined}
      className={isFullscreen ? "fullscreen-container" : ""}
    >
      <div 
        ref={containerRef}
        className="video-container relative rounded-lg overflow-hidden mb-6"
        style={{ 
          paddingBottom: '56.25%', // 16:9 aspect ratio
          height: 0,
          background: '#000',
          maxWidth: isFullscreen ? '100vw' : '100%',
          margin: '0 auto',
        }}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        <video 
          ref={videoRef}
          controls 
          className="absolute top-0 left-0 w-full h-full object-contain"
          onLoadedMetadata={(e) => {
            const video = e.currentTarget;
            // Set object-contain to display video properly without black bars
            video.classList.remove('object-cover');
            video.classList.add('object-contain');
            console.log("Video loaded, using object-contain for proper display");
          }}
        >
          <source src={processedVideoSrc || videoSrc} type="video/mp4" />
          Your browser does not support the video tag.
        </video>

        {/* Only show the overlay if we have an overlay image AND we're not showing a processed video */}
        {overlayImageSrc && !processedVideoSrc && (
          <img 
            ref={overlayRef}
            className="overlay-preview absolute cursor-move"
            src={overlayImageSrc} 
            alt="Brand Overlay" 
            style={{
              width: '120px', // Fixed width as specified in requirements
              height: 'auto',  // Auto height to maintain aspect ratio
              opacity: 0.85,   // Fixed opacity as specified in requirements
              position: 'absolute',
              zIndex: 10,
              left: `${customPosition.x}px`,
              top: `${customPosition.y}px`,
              filter: 'drop-shadow(0 0 3px rgba(0,0,0,0.5))',
              transition: isDragging ? 'none' : 'opacity 0.2s ease-in-out'
            }}
            onMouseDown={handleMouseDown}
          />
        )}
      </div>
    </div>
  );
}