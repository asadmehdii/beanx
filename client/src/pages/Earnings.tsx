import { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import EarningsCard from "@/components/EarningsCard";
import VideoTable from "@/components/VideoTable";
import PayoutMethods from "@/components/PayoutMethods";
import PaymentHistory from "@/components/PaymentHistory";
import CashoutModal from "@/components/CashoutModal";
import { apiRequest } from "@/lib/queryClient";
import { Video, EarningsSummary } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { Upload, ExternalLink } from "lucide-react";
import { FaDollarSign, FaEye, FaVideo, FaWallet } from "react-icons/fa";
import { useVideos } from "@/context/VideosContext";
import { useAuth } from "@/hooks/use-auth";
import { SiTiktok, SiYoutube, SiInstagram } from "react-icons/si";

interface ApiSummary {
  totalViews: number;
  totalEarningsCents: number;
  availableBalanceCents: number;
  activeVideos: number;
}

interface ApiListItem {
  videoId: number;
  platform: string;
  brandName: string;
  publishedAt: string;
  totalViews: number;
  viewsAlreadyPaid: number;
  viewsUnpaid: number;
  earningsCents: number;
  status: string;
  videoUrl: string;
}

export default function Earnings() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const { user } = useAuth();
  const [processingCashout, setProcessingCashout] = useState(false);
  const [cashoutModalOpen, setCashoutModalOpen] = useState(false);
  const queryClient = useQueryClient();
  const [platformFilter, setPlatformFilter] = useState<string | null>(null);
  const { videos: addedVideos } = useVideos();

  const { data: summary } = useQuery<ApiSummary>({ queryKey: ["/api/earnings/summary"] });
  const { data: list } = useQuery<ApiListItem[]>({ queryKey: ["/api/earnings/list"] });

  const earningsSummary = useMemo(() => {
    if (!summary) return null;
    return {
      totalEarnings: (Number(summary.totalEarningsCents||0) / 100),
      totalViews: Number(summary.totalViews||0),
      availableBalance: (Number(summary.availableBalanceCents||0) / 100),
      activeVideos: Number(summary.activeVideos||0),
      earningsChange: 0,
      viewsChange: 0,
      newVideos: 0
    } as EarningsSummary;
  }, [summary]);

  const apiVideos = useMemo(() => {
    const rows = list || [];
    return rows.map((it) => ({
      id: it.videoId,
      userId: user?.id || 0,
      title: `${it.brandName} ${it.platform}`,
      description: "",
      url: it.videoUrl || "",
      thumbnailUrl: "",
      publishedAt: it.publishedAt,
      postId: String(it.videoId),
      postUrl: it.videoUrl || "",
      views: Number(it.viewsUnpaid||0),
      earnings: Number(it.earningsCents||0)/100,
      status: (it.status?.toLowerCase?.() === 'rejected' ? 'Rejected' : 'Active') as any,
      brand: { id: 0, name: it.brandName, logoUrl: '', payoutPerMillion: 0 },
      viewsTotal: Number(it.totalViews||0),
      viewsAlreadyPaid: Number(it.viewsAlreadyPaid||0),
      viewsEligible: Number(it.viewsUnpaid||0)
    }));
  }, [list, user]);

  const allVideos = useMemo(() => [...apiVideos], [apiVideos]);

  const filteredVideos = useMemo(() => {
    if (!platformFilter) return allVideos;
    return allVideos.filter(v => v.postUrl.toLowerCase().includes(platformFilter));
  }, [allVideos, platformFilter]);

  const refreshStats = async () => {
    try {
      queryClient.invalidateQueries({ queryKey: ["/api/earnings/summary"] });
      queryClient.invalidateQueries({ queryKey: ["/api/earnings/list"] });
      toast({ title: "Refreshed" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to refresh", variant: "destructive" });
    }
  };

  const openCashoutModal = () => setCashoutModalOpen(true);

  if (!earningsSummary) {
    return (
      <div className="py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-center">
        <div className="animate-spin w-12 h-12 border-4 border-brand-blue border-t-transparent rounded-full mx-auto"></div>
        <p className="mt-4 text-gray-300">Loading your earnings data...</p>
      </div>
    );
  }

  return (
    <div className="py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold mb-2">Earnings Dashboard</h1>
        <p className="text-gray-300 max-w-2xl mx-auto">Track your views and earnings across all your published videos.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <EarningsCard title="Total Earnings" value={`$${earningsSummary.totalEarnings.toFixed(2)}`} icon={<FaDollarSign className="h-7 w-7 text-brand-blue" />} trend={0} trendText="" />
        <EarningsCard title="Total Views" value={`${earningsSummary.totalViews}`} icon={<FaEye className="h-7 w-7 text-brand-light-blue" />} trend={0} trendText="" />
        <EarningsCard title="Active Videos" value={`${earningsSummary.activeVideos}`} icon={<FaVideo className="h-7 w-7 text-cyan-400" />} trend={0} trendText="" trendIsCount />
        <EarningsCard title="Available Balance" value={`$${earningsSummary.availableBalance.toFixed(2)}`} icon={<FaWallet className="h-7 w-7 text-green-400" />} trend={0} trendText="" />
      </div>

      <div className="dark-box glass-effect-dark rounded-xl overflow-hidden mb-8">
        <div className="p-6 border-b border-gray-800 flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4">
          <h2 className="text-lg font-medium text-white">Your Published Videos</h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center bg-gray-900 rounded-lg overflow-hidden mr-2 border border-gray-800">
              <button onClick={() => setPlatformFilter(null)} className={`px-3 py-1.5 text-sm ${!platformFilter ? 'bg-brand-blue text-white' : 'text-gray-300 hover:bg-gray-800'}`}>All</button>
              <button onClick={() => setPlatformFilter('tiktok')} className={`px-3 py-1.5 text-sm ${platformFilter==='tiktok'?'bg-brand-blue text-white':'text-gray-300 hover:bg-gray-800'}`}>TikTok</button>
              <button onClick={() => setPlatformFilter('youtube')} className={`px-3 py-1.5 text-sm ${platformFilter==='youtube'?'bg-brand-blue text-white':'text-gray-300 hover:bg-gray-800'}`}>YouTube</button>
              <button onClick={() => setPlatformFilter('instagram')} className={`px-3 py-1.5 text-sm ${platformFilter==='instagram'?'bg-brand-blue text-white':'text-gray-300 hover:bg-gray-800'}`}>Instagram</button>
            </div>
            <Button className="flex items-center bg-gray-800 hover:bg-gray-700 text-gray-200 px-4 py-2 rounded-lg text-sm mr-2" onClick={refreshStats}>Refresh Stats</Button>
            <Button className="flex items-center bg-brand-blue hover:bg-brand-dark-blue text-white px-4 py-2 rounded-lg text-sm" onClick={() => navigate("/upload")}>Upload New</Button>
          </div>
        </div>
        <div>
          <VideoTable videos={filteredVideos} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
        <div className="col-span-2"><PayoutMethods availableBalance={earningsSummary?.availableBalance ?? 0} onCashout={openCashoutModal} /></div>
        <div><PaymentHistory /></div>
      </div>

      <CashoutModal open={cashoutModalOpen} onClose={() => setCashoutModalOpen(false)} onCashout={()=>{}} availableBalance={earningsSummary?.availableBalance ?? 0} processingCashout={processingCashout} />
    </div>
  );
}
