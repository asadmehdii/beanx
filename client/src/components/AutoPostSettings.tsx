import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";

type Platform = 'youtube' | 'twitter' | 'instagram' | 'tiktok';

interface PlatformConfig {
  label: string;
  color: string;
  logo: string;
}

interface AutoPostSettings {
  enabled: boolean;
  platforms: {
    youtube: boolean;
    twitter: boolean;
    instagram: boolean;
    tiktok: boolean;
  };
  scheduleType: 'immediate' | 'scheduled';
  scheduledTime?: string;
  defaultTitle?: string;
  defaultDescription?: string;
  defaultHashtags?: string[];
}

const platformConfigs: Record<Platform, PlatformConfig> = {
  youtube: {
    label: 'YouTube',
    color: 'bg-red-600',
    logo: '🎬',
  },
  twitter: {
    label: 'Twitter',
    color: 'bg-blue-500',
    logo: '🐦',
  },
  instagram: {
    label: 'Instagram',
    color: 'bg-pink-600',
    logo: '📸',
  },
  tiktok: {
    label: 'TikTok',
    color: 'bg-black',
    logo: '🎵',
  },
};

export default function AutoPostSettings() {
  const { toast } = useToast();
  const [localSettings, setLocalSettings] = useState<AutoPostSettings | null>(null);
  const [hashtags, setHashtags] = useState<string>('');

  // Fetch existing auto-post settings
  const { data, isLoading, error } = useQuery({
    queryKey: ['/api/auto-post'],
    queryFn: async () => {
      try {
        const res = await apiRequest('GET', '/api/auto-post');
        const data = await res.json();
        return data.settings;
      } catch (error) {
        // If 404, return null (user doesn't have settings yet)
        if ((error as any).status === 404) {
          return null;
        }
        throw error;
      }
    },
  });

  // Update settings mutation
  const updateSettingsMutation = useMutation({
    mutationFn: async (settings: Partial<AutoPostSettings>) => {
      const res = await apiRequest('POST', '/api/auto-post', settings);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/auto-post'] });
      toast({
        title: "Settings updated",
        description: "Your auto-post settings have been saved successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to update settings",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        variant: "destructive",
      });
    },
  });

  // Reset settings mutation
  const resetSettingsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('DELETE', '/api/auto-post');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/auto-post'] });
      toast({
        title: "Settings reset",
        description: "Your auto-post settings have been reset to defaults.",
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to reset settings",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        variant: "destructive",
      });
    },
  });

  // Update local state when data is fetched
  useEffect(() => {
    if (data) {
      setLocalSettings(data);
      setHashtags(data.defaultHashtags?.join(', ') || '');
    } else if (data === null) {
      // Default settings if user doesn't have settings yet
      setLocalSettings({
        enabled: false,
        platforms: {
          youtube: true,
          twitter: true,
          instagram: true,
          tiktok: true,
        },
        scheduleType: 'immediate',
        defaultTitle: '',
        defaultDescription: '',
        defaultHashtags: [],
      });
      setHashtags('');
    }
  }, [data]);

  // Handle toggle for main auto-post feature
  const handleToggleAutoPost = (checked: boolean) => {
    if (!localSettings) return;
    
    setLocalSettings({
      ...localSettings,
      enabled: checked,
    });
  };

  // Handle toggle for platform
  const handleTogglePlatform = (platform: Platform, checked: boolean) => {
    if (!localSettings) return;
    
    setLocalSettings({
      ...localSettings,
      platforms: {
        ...localSettings.platforms,
        [platform]: checked,
      },
    });
  };

  // Handle schedule type change
  const handleScheduleTypeChange = (value: string) => {
    if (!localSettings) return;
    
    setLocalSettings({
      ...localSettings,
      scheduleType: value as 'immediate' | 'scheduled',
    });
  };

  // Handle input changes
  const handleInputChange = (field: keyof AutoPostSettings, value: string) => {
    if (!localSettings) return;
    
    setLocalSettings({
      ...localSettings,
      [field]: value,
    });
  };

  // Handle hashtags input
  const handleHashtagsChange = (value: string) => {
    setHashtags(value);
    
    if (!localSettings) return;
    
    const tags = value
      .split(',')
      .map(tag => tag.trim())
      .filter(tag => tag.length > 0);
    
    setLocalSettings({
      ...localSettings,
      defaultHashtags: tags,
    });
  };

  // Save settings
  const handleSaveSettings = () => {
    if (!localSettings) return;
    updateSettingsMutation.mutate(localSettings);
  };

  // Reset settings
  const handleResetSettings = () => {
    resetSettingsMutation.mutate();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <h3 className="text-xl font-semibold mb-2">Error loading settings</h3>
        <p className="text-muted-foreground">
          {error instanceof Error ? error.message : "An unknown error occurred. Please try again."}
        </p>
      </div>
    );
  }

  if (!localSettings) {
    return null;
  }

  return (
    <Card className="w-full dark-card glass-effect-dark">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Auto-Post Settings</CardTitle>
            <CardDescription>
              Configure automatic posting of your videos to connected platforms
            </CardDescription>
          </div>
          <div className="flex items-center space-x-2">
            <Label htmlFor="auto-post-toggle" className="text-sm font-medium">
              {localSettings.enabled ? 'Enabled' : 'Disabled'}
            </Label>
            <Switch
              id="auto-post-toggle"
              checked={localSettings.enabled}
              onCheckedChange={handleToggleAutoPost}
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div>
          <h3 className="text-lg font-medium mb-3">Platforms</h3>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {Object.entries(platformConfigs).map(([platform, config]) => (
              <div 
                key={platform}
                className={`p-4 rounded-lg border ${
                  localSettings.platforms[platform as Platform] 
                  ? 'border-primary bg-primary/5' 
                  : 'border-gray-700 bg-gray-800/50'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center">
                    <span className="mr-2 text-xl">{config.logo}</span>
                    <span className="font-medium">{config.label}</span>
                  </div>
                  <Switch
                    checked={localSettings.platforms[platform as Platform]}
                    onCheckedChange={(checked) => handleTogglePlatform(platform as Platform, checked)}
                    disabled={!localSettings.enabled}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <Separator className="bg-gray-700" />

        <div>
          <h3 className="text-lg font-medium mb-3">Posting Schedule</h3>
          <RadioGroup 
            value={localSettings.scheduleType}
            onValueChange={handleScheduleTypeChange}
            disabled={!localSettings.enabled}
            className="space-y-3"
          >
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="immediate" id="immediate" />
              <Label htmlFor="immediate">Post immediately after upload</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="scheduled" id="scheduled" />
              <Label htmlFor="scheduled">Schedule posts</Label>
            </div>
          </RadioGroup>

          {localSettings.scheduleType === 'scheduled' && (
            <div className="mt-4">
              <Label htmlFor="scheduled-time">Schedule Time</Label>
              <Input 
                id="scheduled-time"
                type="datetime-local"
                value={localSettings.scheduledTime || ''}
                onChange={(e) => handleInputChange('scheduledTime', e.target.value)}
                className="mt-1 bg-gray-800 border-gray-700"
                disabled={!localSettings.enabled}
              />
              <p className="text-sm text-gray-400 mt-1">
                Set a future date and time for your post to be published
              </p>
            </div>
          )}
        </div>

        <Separator className="bg-gray-700" />

        <div>
          <h3 className="text-lg font-medium mb-3">Default Content</h3>
          <div className="space-y-4">
            <div>
              <Label htmlFor="default-title">Default Title</Label>
              <Input 
                id="default-title"
                placeholder="Enter a default title for your posts"
                value={localSettings.defaultTitle || ''}
                onChange={(e) => handleInputChange('defaultTitle', e.target.value)}
                disabled={!localSettings.enabled}
                className="bg-gray-800 border-gray-700"
              />
            </div>
            
            <div>
              <Label htmlFor="default-description">Default Description</Label>
              <Textarea 
                id="default-description"
                placeholder="Enter a default description for your posts"
                value={localSettings.defaultDescription || ''}
                onChange={(e) => handleInputChange('defaultDescription', e.target.value)}
                className="min-h-[100px] bg-gray-800 border-gray-700"
                disabled={!localSettings.enabled}
              />
            </div>
            
            <div>
              <Label htmlFor="default-hashtags">Default Hashtags</Label>
              <Input 
                id="default-hashtags"
                placeholder="Enter comma-separated hashtags"
                value={hashtags}
                onChange={(e) => handleHashtagsChange(e.target.value)}
                disabled={!localSettings.enabled}
                className="bg-gray-800 border-gray-700"
              />
              {localSettings.defaultHashtags && localSettings.defaultHashtags.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {localSettings.defaultHashtags.map((tag, index) => (
                    <Badge key={index} variant="secondary">#{tag}</Badge>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </CardContent>
      <CardFooter className="flex justify-between">
        <Button 
          variant="outline" 
          onClick={handleResetSettings}
          disabled={resetSettingsMutation.isPending}
          className="border-gray-700 hover:bg-gray-800"
        >
          {resetSettingsMutation.isPending && (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          )}
          Reset to Default
        </Button>
        <Button 
          onClick={handleSaveSettings}
          disabled={updateSettingsMutation.isPending}
        >
          {updateSettingsMutation.isPending && (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          )}
          Save Settings
        </Button>
      </CardFooter>
    </Card>
  );
}