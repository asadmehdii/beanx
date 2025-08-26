import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSponsorAuth } from "@/hooks/use-sponsor-auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { ExternalLink, ChevronLeft, ChevronRight, SortAsc, SortDesc, Download } from "lucide-react";
import { format } from "date-fns";

interface VideoItem {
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

interface VideosResponse {
  items: VideoItem[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

const sortOptions = [
  { value: "recent", label: "Most recent" },
  { value: "views", label: "Most viewed" },
  { value: "likes", label: "Most liked" },
];

const pageSizeOptions = [
  { value: "20", label: "20 per page" },
  { value: "50", label: "50 per page" },
  { value: "100", label: "100 per page" },
];

const ranges = ["7d", "30d", "90d", "all"] as const;

type Range = typeof ranges[number];

export default function SponsorVideos() {
  const { isAuthenticated, brand } = useSponsorAuth();
  
  const [range, setRange] = useState<Range>("30d");
  const [sort, setSort] = useState("recent");
  const [dir, setDir] = useState<"asc" | "desc">("desc");
  const [pageSize, setPageSize] = useState(20);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  
  const handleSearchChange = (value: string) => {
    setSearch(value);
    setTimeout(() => {
      setDebouncedSearch(value);
      setPage(1);
    }, 300);
  };
  
  const { data: rawData, isLoading, isError } = useQuery<any>({
    queryKey: ['/api/sponsor/videos', range, sort, dir, pageSize, page, debouncedSearch],
    queryFn: async () => {
      const params = new URLSearchParams({
        range,
        sort,
        dir,
        pageSize: pageSize.toString(),
        page: page.toString(),
      });
      if (debouncedSearch) params.append('search', debouncedSearch);
      const res = await fetch(`/api/sponsor/videos?${params.toString()}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch videos');
      return res.json();
    },
    enabled: isAuthenticated,
  });

  const parsed: VideosResponse = useMemo(() => {
    const itemsRaw: any[] = (rawData?.items ?? rawData?.videos ?? []) as any[];
    const items: VideoItem[] = itemsRaw.map((v) => ({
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

    const total = Number(rawData?.total ?? items.length ?? 0);
    const totalPages = Math.max(1, Number(rawData?.totalPages ?? Math.ceil(total / pageSize)));

    return {
      items,
      page: Number(rawData?.page ?? page),
      pageSize: Number(rawData?.pageSize ?? pageSize),
      total,
      totalPages,
    };
  }, [rawData, page, pageSize]);

  const displayItems = useMemo(() => {
    const copy = [...parsed.items];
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
    // recent
    copy.sort((a, b) => {
      const da = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
      const db = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
      return (da - db) * (dir === 'asc' ? 1 : -1);
    });
    return copy;
  }, [parsed.items, sort, dir]);
  
  const downloadCSV = () => {
    const params = new URLSearchParams({ range, sort, dir });
    if (debouncedSearch) params.append('search', debouncedSearch);
    window.open(`/api/sponsor/videos.csv?${params.toString()}`, '_blank');
  };
  
  const formatNumber = (num: number) => {
    if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
    if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
    return num.toString();
  };
  
  const formatDate = (dateString: string | null) => {
    if (!dateString) return '-';
    try { return format(new Date(dateString), 'MMM d, yyyy'); } catch { return dateString; }
  };
  
  const getPlatformColor = (platform: string) => {
    switch ((platform || '').toLowerCase()) {
      case 'youtube': return 'bg-red-500';
      case 'tiktok': return 'bg-black';
      case 'instagram': return 'bg-pink-500';
      default: return 'bg-gray-500';
    }
  };

  const isValidVideoUrl = (url: string | null) => {
    if (!url) return false;
    if (url.includes('test-')) return false;
    return true;
  };
  
  return (
    <div className="container py-8">
      <h1 className="text-3xl font-bold mb-6">{brand?.name || 'Brand'} Videos</h1>
      
      <div className="flex flex-col md:flex-row gap-4 mb-6">
        <div className="flex-1">
          <Tabs value={range} onValueChange={(value) => { setRange(value as Range); setPage(1); }}>
            <TabsList className="w-full">
              <TabsTrigger value="7d" className="flex-1">7 Days</TabsTrigger>
              <TabsTrigger value="30d" className="flex-1">30 Days</TabsTrigger>
              <TabsTrigger value="90d" className="flex-1">90 Days</TabsTrigger>
              <TabsTrigger value="all" className="flex-1">All Time</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        
        <div className="flex gap-2 items-center">
          <Select value={sort} onValueChange={(value) => { setSort(value); setPage(1); }}>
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
          
          <Button variant="outline" size="icon" onClick={() => setDir(dir === 'asc' ? 'desc' : 'asc')} className="h-10 w-10">
            {dir === 'asc' ? <SortAsc size={16} /> : <SortDesc size={16} />}
          </Button>
        </div>
        
        <div className="flex gap-2 items-center">
          <Input placeholder="Search title or creator" value={search} onChange={(e) => handleSearchChange(e.target.value)} className="w-full md:w-[250px]" />
          
          <Select value={pageSize.toString()} onValueChange={(value) => { setPageSize(parseInt(value, 10)); setPage(1); }}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Page size" />
            </SelectTrigger>
            <SelectContent>
              {pageSizeOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          
          <Button variant="outline" onClick={downloadCSV}>
            <Download size={16} className="mr-2" />
            Export CSV
          </Button>
        </div>
      </div>
      
      <Card className="mb-6">
        <CardHeader className="pb-0">
          <CardTitle>
            {isLoading ? (<Skeleton className="h-6 w-32" />) : (`${parsed?.total || 0} Videos`)}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center space-x-4">
                  <Skeleton className="h-12 w-12 rounded-md" />
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : isError ? (
            <div className="text-center py-8">
              <p className="text-red-500">Failed to load videos. Please try again.</p>
            </div>
          ) : (parsed?.items.length ?? 0) === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground">No videos found matching your criteria.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-3">Title</th>
                    <th className="text-left p-3">Platform</th>
                    <th className="text-left p-3">Published</th>
                    <th className="text-right p-3">Views</th>
                    <th className="text-right p-3">Likes</th>
                    <th className="text-left p-3">Creator</th>
                    <th className="text-left p-3">Status</th>
                    <th className="text-center p-3">Link</th>
                  </tr>
                </thead>
                <tbody>
                  {displayItems.map((video) => (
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
                      <td className="p-3">
                        <Badge variant="outline">
                          {video.status.charAt(0).toUpperCase() + video.status.slice(1)}
                        </Badge>
                      </td>
                      <td className="p-3 text-center">
                        {isValidVideoUrl(video.videoUrl) ? (
                          <a href={video.videoUrl!} target="_blank" rel="noopener noreferrer" className="inline-block hover:text-primary">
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
            </div>
          )}
          
          {parsed && parsed.totalPages > 1 && (
            <div className="flex items-center justify-between mt-6">
              <p className="text-sm text-muted-foreground">Page {parsed.page} of {parsed.totalPages}</p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setPage(Math.max(1, page - 1))} disabled={page <= 1}>
                  <ChevronLeft size={16} />
                  Previous
                </Button>
                <Button variant="outline" size="sm" onClick={() => setPage(Math.min(parsed.totalPages, page + 1))} disabled={page >= parsed.totalPages}>
                  Next
                  <ChevronRight size={16} />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
} 