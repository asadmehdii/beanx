import React, { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useSponsorAuth } from "@/hooks/use-sponsor-auth";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocation } from "wouter";
import { ArrowRight, ExternalLink, SortDesc, SortAsc, LogOut } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";

const ranges = ["7d", "30d", "90d", "all"] as const;
const sortOptions = [
  { value: "recent", label: "Latest" },
  { value: "views", label: "Most viewed" },
  { value: "likes", label: "Most liked" },
];

// Mettre à jour l'interface KPIs pour supprimer approvedCount
interface KPIs {
  views: number;
  videosCount: number;
  estimatedSpend: number;
  topCreator: any | null;
  topVideo: any | null;
}

// Interface pour les vidéos du sponsor
interface SponsorVideo {
  id: number;
  title: string;
  platform: string;
  publishedAt: string | null;
  status: string;
  views: number;
  likes: number;
  comments: number;
  creatorName: string;
  videoUrl: string | null;
}

type SeriesPoint = { date: string; views: number };

export default function SponsorOverview() {
  const { brand, isAuthenticated, logout } = useSponsorAuth();
  const [range, setRange] = useState<(typeof ranges)[number]>("30d");
  const [sort, setSort] = useState<string>("recent");
  const [dir, setDir] = useState<"asc" | "desc">("desc");
  const [, navigate] = useLocation();
  const { toast } = useToast();

  const { data: rawKpis, isLoading: kpisLoading, isError: kpisError } = useQuery<any>({
    queryKey: ['/api/sponsor/overview/kpis', range],
    queryFn: async () => {
      const res = await fetch(`/api/sponsor/overview/kpis?range=${range}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch KPIs');
      return res.json();
    },
    enabled: isAuthenticated
  });

  const safeKpis: KPIs = useMemo(() => {
    const k = rawKpis || {};
    return {
      views: Number(k.views ?? k.totalViews ?? 0),
      videosCount: Number(k.videosCount ?? k.count ?? 0),
      estimatedSpend: Number(k.estimatedSpend ?? 0),
      topCreator: k.topCreator ?? null,
      topVideo: k.topVideo ?? null,
    };
  }, [rawKpis]);

  const { data: series, isError: seriesError } = useQuery<SeriesPoint[]>({
    queryKey: ["/api/sponsor/overview/timeseries", range],
    queryFn: async () => {
      const res = await fetch(`/api/sponsor/overview/timeseries?range=${range}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch timeseries");
      return res.json();
    },
    enabled: isAuthenticated,
  });
  
  // Récupérer les vidéos les plus récentes pour la marque
  const { data: videosData, isLoading: videosLoading, isError: videosError } = useQuery<any>({
    queryKey: ['/api/sponsor/videos', range, sort, dir, 1, 5],
    queryFn: async () => {
      const params = new URLSearchParams({ range, sort, dir, page: '1', pageSize: '5' });
      const res = await fetch(`/api/sponsor/videos?${params.toString()}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch videos');
      return res.json();
    },
    enabled: isAuthenticated,
  });

  // Local list state for load-more behavior
  const [items, setItems] = useState<SponsorVideo[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);

  // Initialize items from first-page data or when filters change
  useEffect(() => {
    const list: any[] = (videosData?.items ?? videosData?.videos ?? []) as any[];
    const mapped: SponsorVideo[] = list.map((v) => ({
      id: Number(v.id),
      title: v.title ?? '(untitled)',
      platform: (v.platform ?? 'unknown') as string,
      publishedAt: v.publishedAt ?? v.createdAt ?? null,
      status: v.status ?? 'active',
      views: Number(v.views ?? 0),
      likes: Number(v.likes ?? 0),
      comments: Number(v.comments ?? 0),
      creatorName: v.creatorName ?? v.creator ?? 'unknown',
      videoUrl: v.videoUrl ?? v.postUrl ?? v.externalUrl ?? v.processedUrl ?? null,
    }));
    setItems(mapped);
    setPage(1);
    setTotal(Number(videosData?.total ?? mapped.length ?? 0));
  }, [videosData, range, sort, dir]);

  const canLoadMore = items.length < total;

  const handleLoadMore = async () => {
    if (loadingMore || !canLoadMore) return;
    setLoadingMore(true);
    const nextPage = page + 1;
    try {
      const params = new URLSearchParams({ range, sort, dir, page: String(nextPage), pageSize: '5' });
      const res = await fetch(`/api/sponsor/videos?${params.toString()}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to load more');
      const json = await res.json();
      const list: any[] = (json.items ?? json.videos ?? []) as any[];
      const mapped: SponsorVideo[] = list.map((v) => ({
        id: Number(v.id),
        title: v.title ?? '(untitled)',
        platform: (v.platform ?? 'unknown') as string,
        publishedAt: v.publishedAt ?? v.createdAt ?? null,
        status: v.status ?? 'active',
        views: Number(v.views ?? 0),
        likes: Number(v.likes ?? 0),
        comments: Number(v.comments ?? 0),
        creatorName: v.creatorName ?? v.creator ?? 'unknown',
        videoUrl: v.videoUrl ?? v.postUrl ?? v.externalUrl ?? v.processedUrl ?? null,
      }));
      setItems(prev => [...prev, ...mapped]);
      setTotal(Number(json.total ?? 0) + mapped.length); // keep previous total if missing
      setPage(nextPage);
    } catch (e) {
      console.warn(e);
      toast({ title: "Couldn't load videos", variant: "destructive" });
    } finally {
      setLoadingMore(false);
    }
  };

  // Use items for display (with client-side sorting fallback)
  const displayedRows = useMemo(() => {
    const copy = [...items];
    if (sort === 'likes') {
      const allZero = copy.every(v => !v.likes);
      if (allZero) {
        copy.sort((a, b) => (a.views - b.views) * (dir === 'asc' ? 1 : -1));
        return copy;
      }
      copy.sort((a, b) => (a.likes - b.likes) * (dir === 'asc' ? 1 : -1));
      return copy;
    }
    if (sort === 'views') {
      copy.sort((a, b) => (a.views - b.views) * (dir === 'asc' ? 1 : -1));
      return copy;
    }
    copy.sort((a, b) => {
      const da = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
      const db = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
      return (da - db) * (dir === 'asc' ? 1 : -1);
    });
    return copy;
  }, [items, sort, dir]);

  // Helpers d'affichage
  const formatDate = (dateString: string | null) => {
    if (!dateString) return '-';
    try {
      return format(new Date(dateString), 'MMM d, yyyy');
    } catch (e) {
      return dateString;
    }
  };
  
  const formatNumber = (num: number) => {
    if (num >= 1_000_000) {
      return `${(num / 1_000_000).toFixed(1)}M`;
    } else if (num >= 1_000) {
      return `${(num / 1_000).toFixed(1)}K`;
    }
    return num.toString();
  };
  
  const getPlatformColor = (platform: string) => {
    switch ((platform || '').toLowerCase()) {
      case 'youtube':
        return 'bg-red-500';
      case 'tiktok':
        return 'bg-black';
      case 'instagram':
        return 'bg-pink-500';
      default:
        return 'bg-gray-500';
    }
  };

  const isValidVideoUrl = (url: string | null) => {
    if (!url) return false;
    if (url.includes('test-')) return false;
    return true;
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold">
          {brand?.name || "Brand"} Overview
        </h1>
        <Button variant="outline" onClick={logout} className="flex items-center gap-2">
          <LogOut size={16} /> Log out
        </Button>
      </div>

      <div className="flex justify-between items-center mb-6">
        <div>
          <Tabs value={range} onValueChange={(value) => setRange(value as any)}>
            <TabsList>
              <TabsTrigger value="7d">7 Days</TabsTrigger>
              <TabsTrigger value="30d">30 Days</TabsTrigger>
              <TabsTrigger value="90d">90 Days</TabsTrigger>
              <TabsTrigger value="all">All Time</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4 mb-8">
        {/* Views card */}
        <Card>
          <CardHeader className="p-0 pb-2">
            <CardTitle className="text-muted-foreground text-sm">Views</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="text-2xl font-bold">
              {kpisLoading ? <Skeleton className="h-8 w-20" /> : (kpisError ? '0' : (safeKpis.views.toLocaleString()))}
            </div>
          </CardContent>
        </Card>

        {/* Videos card - renamed from Approved */}
        <Card className="p-4">
          <CardHeader className="p-0 pb-2">
            <div className="flex justify-between items-center">
              <CardTitle className="text-muted-foreground text-sm">Videos</CardTitle>
              <Button variant="link" size="sm" className="h-auto p-0" onClick={() => navigate("/sponsor/videos")}>
                View all
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="text-2xl font-bold">
              {kpisLoading ? <Skeleton className="h-8 w-20" /> : (kpisError ? '0' : (safeKpis.videosCount.toLocaleString()))}
            </div>
          </CardContent>
        </Card>

        {/* Estimated spend card */}
        <Card>
          <CardHeader className="p-0 pb-2">
            <CardTitle className="text-muted-foreground text-sm">Estimated Spend</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="text-2xl font-bold">
              {kpisLoading ? <Skeleton className="h-8 w-20" /> : (kpisError ? '$0' : (`$${safeKpis.estimatedSpend.toLocaleString()}`))}
            </div>
          </CardContent>
        </Card>

        {/* Top creator card */}
        <Card>
          <CardHeader className="p-0 pb-2">
            <CardTitle className="text-muted-foreground text-sm">Top Creator</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {kpisLoading ? (
              <Skeleton className="h-8 w-full" />
            ) : safeKpis.topCreator ? (
              <div>
                <div className="text-lg font-medium">{safeKpis.topCreator.name ?? safeKpis.topCreator}</div>
                {safeKpis.topCreator.views != null && (
                  <div className="text-sm text-muted-foreground">{Number(safeKpis.topCreator.views).toLocaleString()} views</div>
                )}
              </div>
            ) : (
              <div className="text-sm text-muted-foreground">No data available</div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="mb-8">
        <CardHeader><CardTitle>Daily views</CardTitle></CardHeader>
        <CardContent style={{ height: 280 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={(seriesError ? [] : (series || []))}>
              <XAxis dataKey="date" tick={{ fill: '#9CA3AF' }} />
              <YAxis tick={{ fill: '#9CA3AF' }} />
              <Tooltip />
              <Line type="monotone" dataKey="views" stroke="#22d3ee" dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
      
      {/* Latest Videos Section */}
      <Card className="mb-8">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Latest Videos</CardTitle>
          <div className="flex items-center gap-4">
            <Select value={sort} onValueChange={(value) => setSort(value)}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                {sortOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Button
              variant="outline"
              size="icon"
              onClick={() => setDir(dir === 'asc' ? 'desc' : 'asc')}
              className="h-10 w-10"
            >
              {dir === 'asc' ? <SortAsc size={16} /> : <SortDesc size={16} />}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {videosLoading ? (
            // Skeletons pendant le chargement
            <div className="space-y-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex items-center space-x-4">
                  <Skeleton className="h-12 w-12 rounded-md" />
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : (videosError || displayedRows.length === 0) ? (
            // État vide/erreur
            <div className="text-center py-8">
              <p className="text-muted-foreground">{videosError ? `Couldn't load videos` : 'No videos found for this period.'}</p>
              <Button 
                variant="outline" 
                className="mt-4"
                onClick={() => setRange('all')}
              >
                View all time videos
              </Button>
            </div>
          ) : (
            // Table des vidéos
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-3">Video</th>
                    <th className="text-left p-3">Platform</th>
                    <th className="text-left p-3">Published</th>
                    <th className="text-right p-3">Views</th>
                    <th className="text-right p-3">Likes</th>
                    <th className="text-left p-3">Creator</th>
                    <th className="text-center p-3">Link</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedRows.map((video) => (
                    <tr key={video.id} className="border-b hover:bg-muted/50">
                      <td className="p-3 max-w-[300px] truncate">{video.title}</td>
                      <td className="p-3">
                        <Badge className={getPlatformColor(video.platform)}>
                          {(video.platform || 'Unknown').charAt(0).toUpperCase() + (video.platform || 'Unknown').slice(1)}
                        </Badge>
                      </td>
                      <td className="p-3">{formatDate(video.publishedAt)}</td>
                      <td className="p-3 text-right">{formatNumber(video.views)}</td>
                      <td className="p-3 text-right">{formatNumber(video.likes)}</td>
                      <td className="p-3">{video.creatorName}</td>
                      <td className="p-3 text-center">
                        {isValidVideoUrl(video.videoUrl) ? (
                          <a
                            href={video.videoUrl!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-block hover:text-primary"
                          >
                            <ExternalLink size={16} />
                          </a>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              
              {/* View more button */}
              <div className="mt-4 flex justify-center">
                <Button 
                  onClick={handleLoadMore}
                  variant="outline"
                  className="flex items-center gap-2"
                  disabled={!canLoadMore || loadingMore}
                >
                  {loadingMore ? 'Loading…' : 'View more videos'}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
} 