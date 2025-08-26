import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { Video, EarningsSummary } from "@/lib/types";
import { 
  Upload, 
  TrendingUp, 
  Wallet, 
  CheckCircle2, 
  Circle, 
  Link as LinkIcon, 
  ArrowRight,
  ExternalLink,
  Calendar,
  BookOpen,
  Trophy,
  CreditCard,
  Info,
  AlertCircle
} from "lucide-react";
import { FaDollarSign, FaEye } from "react-icons/fa";
import { SiTiktok, SiYoutube, SiInstagram } from "react-icons/si";
import { useEffect, useState, useMemo } from "react";
import { useVideos } from "@/context/VideosContext";
import { useAuth } from "@/hooks/use-auth";
import { motion } from "framer-motion";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

// Animation variants for staggered animations
const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1
    }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0 }
};

export default function Home() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { videos: userAddedVideos } = useVideos();
  
  // Query to fetch published videos and earnings data
  const { 
    data: videos = [], 
    isLoading: videosLoading
  } = useQuery<Video[]>({ 
    queryKey: ['/api/videos'],
    refetchOnWindowFocus: false,
  });

  const { 
    data: earningsSummary,
    isLoading: earningsLoading
  } = useQuery<EarningsSummary>({
    queryKey: ['/api/user/earnings'],
  });
  
  // Get most recent videos (up to 3)
  const recentVideos = useMemo(() => {
    if (!user) return [];
    
    const allVideos = [...videos, ...userAddedVideos].filter(video => {
      // Filtrer pour n'inclure que les vidéos de l'utilisateur connecté
      return video.userId === user.id;
    });
    
    if (allVideos.length === 0) return [];
    
    return allVideos
      .sort((a, b) => {
        const dateA = new Date(a.publishedAt || 0);
        const dateB = new Date(b.publishedAt || 0);
        return dateB.getTime() - dateA.getTime();
      })
      .slice(0, 3); // Get top 3 most recent videos
  }, [videos, userAddedVideos, user]);

  // Calculate creator progress
  const creatorProgress = useMemo(() => {
    let steps = [
      { id: 1, label: "Connect a platform", completed: false },
      { id: 2, label: "Upload a video", completed: false },
      { id: 3, label: "Add a brand overlay", completed: false },
      { id: 4, label: "Cash out earnings", completed: false }
    ];
    
    // Check platform connection
    if (userAddedVideos.length > 0 || videos.length > 0) {
      steps[0].completed = true;
    }
    
    // Check video upload
    if (videos.length > 0 || userAddedVideos.length > 0) {
      steps[1].completed = true;
    }
    
    // Check if any video has a brand
    const hasOverlay = [...videos, ...userAddedVideos].some(video => 
      video.brand && video.brand.id > 0 && video.brand.name !== 'Added Manually'
    );
    if (hasOverlay) {
      steps[2].completed = true;
    }
    
    // Check if user has cashed out (this is hypothetical, would need actual data)
    const hasCashedOut = false; // Replace with actual check when available
    if (hasCashedOut) {
      steps[3].completed = true;
    }
    
    // Calculate percentage
    const completedSteps = steps.filter(step => step.completed).length;
    const progressPercentage = (completedSteps / steps.length) * 100;
    
    return {
      steps,
      progressPercentage,
      completedSteps,
      nextStepIndex: steps.findIndex(step => !step.completed)
    };
  }, [videos, userAddedVideos]);

  // Get the next step message
  const getNextStepMessage = () => {
    const nextStepIndex = creatorProgress.nextStepIndex;
    
    if (nextStepIndex === -1) {
      return "Congratulations! You've completed all steps.";
    }
    
    switch (nextStepIndex) {
      case 0:
        return "You're 4 steps away from earning — Connect a platform to start!";
      case 1:
        return "You're 3 steps away from earning — Upload your first video!";
      case 2:
        return "You're 2 steps away from earning — Add a brand overlay!";
      case 3:
        return "You're 1 step away from earning — Cash out now!";
      default:
        return "Start your creator journey now!";
    }
  };

  return (
    <motion.div 
      className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto"
      initial="hidden"
      animate="show"
      variants={containerVariants}
    >
      {/* Account Validation Alert */}
      {user && user.approvalStatus === 'pending' && (
        <motion.div className="mb-6" variants={itemVariants}>
          <Alert className="border-amber-500/50 bg-amber-500/10">
            <AlertCircle className="h-5 w-5 text-amber-500" />
            <AlertTitle className="text-amber-500">Account Pending Validation</AlertTitle>
            <AlertDescription className="text-amber-200">
              Your account is being reviewed by our team. You'll be able to access campaigns after manual validation (24-48h).
            </AlertDescription>
          </Alert>
        </motion.div>
      )}

      {/* Rejection Alert */}
      {user && user.approvalStatus === 'rejected' && (
        <motion.div className="mb-6" variants={itemVariants}>
          <Alert variant="destructive">
            <AlertCircle className="h-5 w-5" />
            <AlertTitle>Account Validation Failed</AlertTitle>
            <AlertDescription>
              {user.rejectionReason || 'Your account validation was rejected. Please contact support for more information.'}
            </AlertDescription>
          </Alert>
        </motion.div>
      )}

      {/* Welcome Back Section */}
      <motion.div className="mb-10" variants={itemVariants}>
        <h1 className="text-3xl md:text-4xl font-bold mb-3 text-[#00D0FF]" style={{ textShadow: "0 0 10px rgba(0, 208, 255, 0.3)" }}>
          Welcome back, {user?.displayName || user?.username || 'Creator'}
        </h1>
        <p className="text-gray-400 max-w-2xl">
          Track your video performance, upload new content, and manage your monetization in one place.
        </p>
      </motion.div>

      {/* Latest Uploads Section */}
      <motion.div className="mb-8" variants={itemVariants}>
        <Card className="glassmorphism overflow-hidden border border-cyan-500/20 transition-[opacity,transform,box-shadow] duration-300 hover:border-cyan-500/40 hover:shadow-[0_0_15px_rgba(0,208,255,0.15)] rounded-2xl">
          <CardHeader className="pb-2 border-b border-cyan-500/10">
            <CardTitle className="text-xl text-[#00D0FF]">Your Latest Uploads</CardTitle>
            <CardDescription className="text-gray-400">Recently published videos</CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            {recentVideos.length > 0 ? (
              <div className="space-y-3">
                {recentVideos.slice(0, 3).map((video, index) => {
                  // Determine platform icon
                  let PlatformIcon = SiTiktok;
                  let platformColor = "text-white";
                  
                  if (video.postUrl) {
                    if (video.postUrl.includes('youtube') || video.postUrl.includes('youtu.be')) {
                      PlatformIcon = SiYoutube;
                      platformColor = "text-red-500";
                    } else if (video.postUrl.includes('instagram')) {
                      PlatformIcon = SiInstagram;
                      platformColor = "text-pink-500";
                    }
                  }
                  
                  return (
                    <div 
                      key={video.id || index} 
                      className="p-4 rounded-lg glassmorphism-light border border-cyan-500/10 hover:border-cyan-500/30 transition-[opacity,transform,box-shadow] hover:shadow-[0_0_10px_rgba(0,208,255,0.1)] flex items-center"
                    >
                      <div className="h-12 w-12 bg-gray-800 rounded-md flex items-center justify-center mr-4 flex-shrink-0">
                        <PlatformIcon className={`h-6 w-6 ${platformColor}`} />
                      </div>
                      
                      <div className="min-w-0 flex-1">
                        <h4 className="text-white font-medium truncate">
                          {video.title}
                        </h4>
                        <div className="flex items-center text-xs text-gray-400 mt-1">
                          <Calendar className="h-3 w-3 mr-1" />
                          {new Date(video.publishedAt).toLocaleDateString()}
                          
                          {video.brand && video.brand.name && (
                            <span className="ml-3 flex items-center">
                              <span className="h-2 w-2 rounded-full bg-cyan-500 mr-1"></span>
                              {video.brand.name}
                            </span>
                          )}
                        </div>
                      </div>
                      
                      <div className="flex items-center space-x-6 ml-4">
                        <div className="flex flex-col items-end">
                          <div className="flex items-center text-cyan-400">
                            <FaEye className="h-3 w-3 mr-1" />
                            <span className="font-medium">{video.views.toLocaleString()}</span>
                          </div>
                          <span className="text-xs text-gray-400">views</span>
                        </div>
                        
                        <div className="flex flex-col items-end">
                          <div className="flex items-center text-green-400">
                            <FaDollarSign className="h-3 w-3 mr-1" />
                            <span className="font-medium">{video.earnings.toFixed(2)}</span>
                          </div>
                          <span className="text-xs text-gray-400">earnings</span>
                        </div>
                        
                        {video.postUrl && (
                          <Button 
                            size="sm" 
                            variant="ghost"
                            onClick={() => window.open(video.postUrl, '_blank')}
                            className="text-[#00D0FF] hover:bg-cyan-500/10 p-1 h-auto"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-4 rounded-xl glassmorphism-light text-center border border-cyan-500/10">
                <p className="text-gray-400 mb-3">No videos published yet</p>
                <Button 
                  size="sm" 
                  onClick={() => navigate("/upload")} 
                  className="bg-[#00D0FF]/80 hover:bg-[#00D0FF] text-gray-900"
                >
                  Upload Your First Video
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* Stats and Creator Journey Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-12">
        {/* Stats Cards */}
        <motion.div 
          className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-8"
          variants={itemVariants}
        >
          {/* Key Stats */}
          <Card className="glassmorphism overflow-hidden border border-cyan-500/20 h-full flex flex-col">
            <CardHeader className="pb-2 border-b border-cyan-500/10">
              <CardTitle className="text-xl text-[#00D0FF]">Your Stats</CardTitle>
              <CardDescription className="text-gray-400">Performance overview</CardDescription>
            </CardHeader>
            <CardContent className="pt-4 flex-1 flex flex-col">
              <div className="grid grid-cols-2 gap-6 mb-auto">
                <div className="flex flex-col items-center justify-center p-4 rounded-xl glassmorphism-light border border-cyan-500/10">
                  <FaDollarSign className="h-8 w-8 text-[#00D0FF] mb-2" />
                  <span className="text-sm text-gray-400">Total Earnings</span>
                  <span className="text-xl font-bold text-white">
                    ${earningsLoading ? "..." : (earningsSummary?.totalEarnings || 0).toFixed(2)}
                  </span>
                </div>
                
                <div className="flex flex-col items-center justify-center p-4 rounded-xl glassmorphism-light border border-cyan-500/10">
                  <FaEye className="h-8 w-8 text-[#00D0FF] mb-2" />
                  <span className="text-sm text-gray-400">Total Views</span>
                  <span className="text-xl font-bold text-white">
                    {earningsLoading ? "..." : (earningsSummary?.totalViews || 0).toLocaleString()}
                  </span>
                </div>
              </div>
              
              <div className="mt-auto pt-6">
                <Button 
                  onClick={() => navigate("/upload")}
                  className="w-full flex items-center justify-center gap-1 bg-[#00D0FF]/80 hover:bg-[#00D0FF] text-gray-900"
                >
                  Upload a New Video <ArrowRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </CardContent>
          </Card>
          
          {/* Road to Creator Success */}
          <Card className="glassmorphism overflow-hidden border border-cyan-500/20 h-full flex flex-col">
            <CardHeader className="pb-2 border-b border-cyan-500/10">
              <CardTitle className="text-xl text-[#00D0FF]">Road to Creator Success</CardTitle>
              <CardDescription className="text-gray-400">Your journey progress</CardDescription>
            </CardHeader>
            <CardContent className="pt-4 flex-1 flex flex-col">
              <div className="mb-6">
                <div className="flex justify-between mb-2">
                  <span className="text-sm text-gray-400">Progress</span>
                  <span className="text-sm font-medium text-white">{creatorProgress.completedSteps}/4</span>
                </div>
                <Progress 
                  value={creatorProgress.progressPercentage} 
                  className="h-2 bg-gray-700" 
                  style={{
                    background: "rgba(30, 41, 59, 0.5)",
                    boxShadow: "0 0 10px rgba(0, 208, 255, 0.1)"
                  }}
                />
              </div>
              
              <div className="space-y-4 mb-auto">
                {creatorProgress.steps.map((step) => (
                  <div key={step.id} className="flex items-center">
                    {step.completed ? (
                      <CheckCircle2 className="h-5 w-5 text-[#00D0FF] mr-3" />
                    ) : (
                      <Circle className="h-5 w-5 text-gray-500 mr-3" />
                    )}
                    <span className={`text-sm ${step.completed ? 'text-white' : 'text-gray-400'}`}>
                      Step {step.id}: {step.label}
                    </span>
                  </div>
                ))}
              </div>
              
              <div className="mt-auto pt-6">
                {creatorProgress.completedSteps < 4 && (
                  <Button 
                    onClick={() => {
                      if (creatorProgress.completedSteps === 0) navigate("/connect-accounts");
                      else if (creatorProgress.completedSteps === 1) navigate("/upload");
                      else if (creatorProgress.completedSteps === 2) navigate("/publish");
                      else navigate("/earnings");
                    }} 
                    className="w-full flex items-center justify-center gap-1 bg-[#00D0FF]/80 hover:bg-[#00D0FF] text-gray-900"
                  >
                    Next Step <ArrowRight className="h-4 w-4 ml-1" />
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>
        
        {/* Platform Support */}
        <motion.div variants={itemVariants}>
          <Card 
            className="glassmorphism h-full border border-cyan-500/20 transition-[opacity,transform,box-shadow] duration-300 hover:border-cyan-500/40 hover:shadow-[0_0_15px_rgba(0,208,255,0.15)] flex flex-col rounded-2xl"
            style={{ transform: "translateZ(0)" }}
          >
            <CardHeader className="pb-2 border-b border-cyan-500/10">
              <CardTitle className="text-xl text-[#00D0FF]">Platform Support</CardTitle>
              <CardDescription className="text-gray-400">Platforms we support</CardDescription>
            </CardHeader>
            <CardContent className="pt-4 flex-1 flex flex-col">
              <ul className="text-sm text-gray-300 space-y-6 mb-auto">
                <li className="flex items-center gap-4">
                  <div className="w-12 h-12 flex items-center justify-center rounded-full bg-black text-white border border-cyan-500/30 shadow-lg" style={{ boxShadow: "0 0 15px rgba(0, 208, 255, 0.15)" }}>
                    <SiTiktok className="h-6 w-6" />
                  </div>
                  <div>
                    <span className="font-medium text-white">TikTok</span>
                    <p className="text-xs text-gray-400">Short-form videos with massive reach</p>
                  </div>
                </li>
                <li className="flex items-center gap-4">
                  <div className="w-12 h-12 flex items-center justify-center rounded-full bg-black text-red-500 border border-red-500/30 shadow-lg" style={{ boxShadow: "0 0 15px rgba(239, 68, 68, 0.15)" }}>
                    <SiYoutube className="h-6 w-6" />
                  </div>
                  <div>
                    <span className="font-medium text-white">YouTube Shorts</span>
                    <p className="text-xs text-gray-400">Vertical videos with monetization</p>
                  </div>
                </li>
                <li className="flex items-center gap-4">
                  <div className="w-12 h-12 flex items-center justify-center rounded-full bg-black text-pink-500 border border-pink-500/30 shadow-lg" style={{ boxShadow: "0 0 15px rgba(225, 48, 108, 0.15)" }}>
                    <SiInstagram className="h-6 w-6" />
                  </div>
                  <div>
                    <span className="font-medium text-white">Instagram Reels</span>
                    <p className="text-xs text-gray-400">Creative short videos for Instagram</p>
                  </div>
                </li>
              </ul>
              <div className="mt-auto pt-6">
                <Button 
                  onClick={() => navigate("/connect-accounts")} 
                  className="w-full flex items-center justify-center gap-1 bg-white/5 hover:bg-white/10 text-white border border-cyan-500/20 transition-[opacity,transform,box-shadow] hover:scale-[1.02] rounded-full glow-hover"
                  style={{ boxShadow: "0 4px 20px rgba(0, 208, 255, 0.1)" }}
                >
                  Connect Your Accounts <ArrowRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </motion.div>
  );
}
