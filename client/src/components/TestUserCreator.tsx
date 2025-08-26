import { useState } from 'react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Loader2, UserPlus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";

export function TestUserCreator() {
  const { toast } = useToast();
  const [isCreating, setIsCreating] = useState(false);
  const [formState, setFormState] = useState({
    videoCount: 3,
    prefix: "test_user",
    connectAccounts: true,
    earnings: true
  });

  const handleCreateTestUser = async () => {
    try {
      setIsCreating(true);
      const response = await apiRequest('POST', '/api/admin/test-user', formState);
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to create test user');
      }

      const result = await response.json();
      
      toast({
        title: "Test User Created",
        description: (
          <div className="mt-2">
            <p><strong>Username:</strong> {result.username}</p>
            <p><strong>Password:</strong> {result.password}</p>
            <p><strong>Videos:</strong> {result.videosCreated || 0}</p>
            {result.connectedAccounts && (
              <p><strong>Connected Accounts:</strong> {Object.keys(result.connectedAccounts).join(', ')}</p>
            )}
          </div>
        ),
        duration: 15000,
      });

    } catch (error) {
      console.error('Error creating test user:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : 'An error occurred creating test user',
        variant: "destructive",
      });
    } finally {
      setIsCreating(false);
    }
  };
  
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormState(prev => ({ ...prev, [name]: value }));
  };
  
  const handleSwitchChange = (name: string, checked: boolean) => {
    setFormState(prev => ({ ...prev, [name]: checked }));
  };
  
  const handleSelectChange = (name: string, value: string) => {
    setFormState(prev => ({ ...prev, [name]: parseInt(value) }));
  };
  
  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UserPlus className="h-5 w-5" />
          Test User Creation
        </CardTitle>
        <CardDescription>
          Create test user accounts with sample data for demonstration purposes.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-2">
          <Label htmlFor="prefix">Username Prefix</Label>
          <Input 
            id="prefix"
            name="prefix"
            value={formState.prefix}
            onChange={handleInputChange}
            placeholder="test_user"
          />
          <p className="text-xs text-muted-foreground">
            A random number will be added to this prefix (e.g., test_user_8372)
          </p>
        </div>
        
        <div className="grid gap-2">
          <Label htmlFor="videoCount">Number of Videos</Label>
          <Select
            defaultValue={formState.videoCount.toString()}
            onValueChange={(value) => handleSelectChange('videoCount', value)}
          >
            <SelectTrigger id="videoCount">
              <SelectValue placeholder="Select number of videos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1">1 Video</SelectItem>
              <SelectItem value="2">2 Videos</SelectItem>
              <SelectItem value="3">3 Videos</SelectItem>
              <SelectItem value="5">5 Videos</SelectItem>
              <SelectItem value="10">10 Videos</SelectItem>
            </SelectContent>
          </Select>
        </div>
        
        <div className="flex items-center space-x-2">
          <Switch
            id="connectAccounts"
            checked={formState.connectAccounts}
            onCheckedChange={(checked) => handleSwitchChange('connectAccounts', checked)}
          />
          <Label htmlFor="connectAccounts">Create dummy connected accounts</Label>
        </div>
        
        <div className="flex items-center space-x-2">
          <Switch
            id="earnings"
            checked={formState.earnings}
            onCheckedChange={(checked) => handleSwitchChange('earnings', checked)}
          />
          <Label htmlFor="earnings">Generate fake earnings data</Label>
        </div>
      </CardContent>
      <CardFooter>
        <Button 
          onClick={handleCreateTestUser} 
          disabled={isCreating}
          className="w-full"
        >
          {isCreating ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Creating Test User...
            </>
          ) : (
            'Create Test User'
          )}
        </Button>
      </CardFooter>
    </Card>
  );
}