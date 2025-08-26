
import FooterPageLayout from "@/components/FooterPageLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Mail, MessageSquare, Phone, MapPin, Clock } from "lucide-react";

export default function ContactUs() {
  return (
    <FooterPageLayout title="Contact Us">
      <div className="prose prose-invert max-w-none mb-8">
        <p className="text-lg">
          We're here to help! If you have any questions, feedback, or inquiries about our platform, 
          please don't hesitate to reach out to our team using any of the methods below.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-10">
        <div className="lg:col-span-2">
          <Card className="bg-slate-900 border-slate-800 shadow-lg">
            <CardContent className="pt-6">
              <h2 className="text-2xl font-bold mb-6 gradient-text">Send Us a Message</h2>
              
              <form className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label htmlFor="name" className="text-sm font-medium text-gray-300">
                      Your Name
                    </label>
                    <Input id="name" placeholder="Enter your name" className="bg-slate-800" />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="email" className="text-sm font-medium text-gray-300">
                      Email Address
                    </label>
                    <Input id="email" type="email" placeholder="Enter your email" className="bg-slate-800" />
                  </div>
                </div>
                
                <div className="space-y-2">
                  <label htmlFor="subject" className="text-sm font-medium text-gray-300">
                    Subject
                  </label>
                  <Input id="subject" placeholder="What's your message about?" className="bg-slate-800" />
                </div>
                
                <div className="space-y-2">
                  <label htmlFor="message" className="text-sm font-medium text-gray-300">
                    Your Message
                  </label>
                  <textarea 
                    id="message" 
                    rows={6} 
                    placeholder="Please provide details about your inquiry..."
                    className="w-full p-3 rounded-md border border-gray-700 bg-slate-800 text-gray-100"
                  ></textarea>
                </div>
                
                <Button type="submit" size="lg" className="w-full">Send Message</Button>
              </form>
            </CardContent>
          </Card>
        </div>
        
        <div className="lg:col-span-1">
          <Card className="bg-slate-900 border-slate-800 shadow-lg h-full">
            <CardContent className="pt-6">
              <h2 className="text-2xl font-bold mb-6 gradient-text">Contact Information</h2>
              
              <div className="space-y-6">
                <div className="flex items-start space-x-4">
                  <Mail className="h-6 w-6 text-brand-blue shrink-0 mt-1" />
                  <div>
                    <h3 className="text-lg font-medium text-white">Email Us</h3>
                    <p className="text-gray-300">support@beanx.com</p>
                    <p className="text-gray-300">partnerships@beanx.com</p>
                  </div>
                </div>
                
                <div className="flex items-start space-x-4">
                  <Phone className="h-6 w-6 text-brand-blue shrink-0 mt-1" />
                  <div>
                    <h3 className="text-lg font-medium text-white">Call Us</h3>
                    <p className="text-gray-300">+1 (888) 555-0123</p>
                    <p className="text-gray-400 text-sm">Monday-Friday, 9AM-6PM EST</p>
                  </div>
                </div>
                
                <div className="flex items-start space-x-4">
                  <MessageSquare className="h-6 w-6 text-brand-blue shrink-0 mt-1" />
                  <div>
                    <h3 className="text-lg font-medium text-white">Live Chat</h3>
                    <p className="text-gray-300">Available from our support page</p>
                    <p className="text-gray-400 text-sm">24/7 for premium users</p>
                  </div>
                </div>
                
                <div className="flex items-start space-x-4">
                  <MapPin className="h-6 w-6 text-brand-blue shrink-0 mt-1" />
                  <div>
                    <h3 className="text-lg font-medium text-white">Office Address</h3>
                    <p className="text-gray-300">
                      123 Innovation Drive<br />
                      Suite 400<br />
                      San Francisco, CA 94103
                    </p>
                  </div>
                </div>
                
                <div className="flex items-start space-x-4">
                  <Clock className="h-6 w-6 text-brand-blue shrink-0 mt-1" />
                  <div>
                    <h3 className="text-lg font-medium text-white">Business Hours</h3>
                    <p className="text-gray-300">
                      Monday - Friday: 9:00 AM - 6:00 PM EST<br />
                      Saturday: 10:00 AM - 2:00 PM EST<br />
                      Sunday: Closed
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
      
      <Card className="bg-slate-900 border-slate-800 shadow-lg">
        <CardContent className="pt-6">
          <h2 className="text-2xl font-bold mb-6 gradient-text">Frequently Asked Questions</h2>
          
          <div className="space-y-6">
            <div>
              <h3 className="text-xl font-medium text-white mb-2">What's the typical response time?</h3>
              <p className="text-gray-300">We strive to respond to all inquiries within 24 hours during business days.</p>
            </div>
            
            <div>
              <h3 className="text-xl font-medium text-white mb-2">How do I report a technical issue?</h3>
              <p className="text-gray-300">Please provide detailed information about the issue, including screenshots if possible, through our contact form or support email.</p>
            </div>
            
            <div>
              <h3 className="text-xl font-medium text-white mb-2">Can I schedule a demo?</h3>
              <p className="text-gray-300">Yes! Enterprise users can schedule a personalized demo with our team. Please contact us with your requirements.</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </FooterPageLayout>
  );
}
