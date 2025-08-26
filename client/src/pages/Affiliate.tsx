import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, Copy, Users, DollarSign } from "lucide-react";
import { useState } from "react";

interface AffiliateStats {
  totalReferrals: number;
  activeReferrals: number;
  totalEarnings: number;
  recentEarnings: Array<{
    id: number;
    referredUsername: string;
    amount: number;
    status: string;
    createdAt: string;
  }>;
}

interface ReferralData {
  referralCode: string;
  referralLink: string;
}

export default function Affiliate() {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  const { data: stats, isLoading } = useQuery<AffiliateStats>({
    queryKey: ['/api/affiliate/stats'],
  });

  const { data: referralData } = useQuery<ReferralData>({
    queryKey: ['/api/affiliate/referral-link'],
  });

  const copyToClipboard = async (text: string, type: 'link' | 'code') => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    toast({
      title: "Copied!",
      description: `Affiliate ${type} copied to clipboard`,
    });
    setTimeout(() => setCopied(false), 2000);
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-[50vh]">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="container max-w-6xl py-8">
      <h1 className="text-3xl font-bold gradient-text mb-6">Affiliate Dashboard</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <Card className="modern-tile">
          <CardHeader>
            <CardTitle className="flex items-center">
              <Users className="mr-2 h-5 w-5" />
              Total Referrals
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{stats?.totalReferrals || 0}</p>
          </CardContent>
        </Card>

        <Card className="modern-tile">
          <CardHeader>
            <CardTitle className="flex items-center">
              <Users className="mr-2 h-5 w-5" />
              Active Referrals
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{stats?.activeReferrals || 0}</p>
          </CardContent>
        </Card>

        <Card className="modern-tile">
          <CardHeader>
            <CardTitle className="flex items-center">
              <DollarSign className="mr-2 h-5 w-5" />
              Affiliate Earnings (5%)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">${stats?.totalEarnings?.toFixed(2) || '0.00'}</p>
          </CardContent>
        </Card>
      </div>

      <Card className="modern-tile mb-8">
        <CardHeader>
          <CardTitle>Your Affiliate Code</CardTitle>
          <CardDescription>Share your affiliate code to earn 5% of your referrals' earnings</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4 mb-4">
            <input 
              type="text" 
              value={referralData?.referralCode || 'Loading...'}
              className="flex-1 bg-gray-800 p-2 rounded border border-gray-700"
              readOnly
            />
            <Button 
              onClick={() => copyToClipboard(referralData?.referralCode || '', 'code')} 
              className="min-w-[100px]"
            >
              <Copy className="mr-2 h-4 w-4" />
              Copy
            </Button>
          </div>
          <p className="text-sm text-gray-400">Or share your referral link:</p>
          <div className="flex gap-4 mt-2">
            <input 
              type="text" 
              value={referralData?.referralLink || 'Loading...'}
              className="flex-1 bg-gray-800 p-2 rounded border border-gray-700"
              readOnly
            />
            <Button 
              onClick={() => copyToClipboard(referralData?.referralLink || '', 'link')} 
              className="min-w-[100px]"
            >
              <Copy className="mr-2 h-4 w-4" />
              Copy
            </Button>
          </div>
        </CardContent>
      </Card>

      {stats?.recentEarnings && stats.recentEarnings.length > 0 && (
        <Card className="modern-tile">
          <CardHeader>
            <CardTitle>Recent Affiliate Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {stats.recentEarnings.map((earning: any) => (
                <div key={earning.id} className="flex justify-between items-center border-b border-gray-800 pb-2">
                  <div>
                    <p className="font-medium">{earning.referredUsername}</p>
                    <p className="text-sm text-gray-400">{new Date(earning.createdAt).toLocaleDateString()}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">${earning.amount.toFixed(2)}</p>
                    <p className="text-sm text-gray-400">{earning.status}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
