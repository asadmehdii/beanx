import FooterPageLayout from "@/components/FooterPageLayout";
import { CheckCircle2 } from "lucide-react";

export default function Pricing() {
  return (
    <FooterPageLayout title="Pricing & Earnings">
      <div className="prose prose-invert max-w-none">
        <p className="lead">BeanX offers a transparent, performance-based monetization system with no upfront costs. Learn how our pricing works and how you can maximize your earnings.</p>
        
        <h2 className="mt-8 text-2xl font-bold">How You Earn</h2>
        <p>Your earnings on BeanX are based on the performance of your videos across multiple platforms. The more views and engagement your content receives, the more you earn.</p>
        
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div className="rounded-lg border border-blue-500/20 bg-black/30 p-6">
            <h3 className="text-xl font-semibold text-white mt-0">View-Based Earnings</h3>
            <p className="mt-2">You earn money for every view your branded videos receive. Rates vary based on:</p>
            <ul className="space-y-2 mt-4">
              <li className="flex items-start">
                <CheckCircle2 className="text-green-500 h-5 w-5 mr-2 mt-0.5 flex-shrink-0" />
                <span>Platform (YouTube, TikTok, Twitter, Instagram)</span>
              </li>
              <li className="flex items-start">
                <CheckCircle2 className="text-green-500 h-5 w-5 mr-2 mt-0.5 flex-shrink-0" />
                <span>Viewer's geographic location</span>
              </li>
              <li className="flex items-start">
                <CheckCircle2 className="text-green-500 h-5 w-5 mr-2 mt-0.5 flex-shrink-0" />
                <span>Video watch duration</span>
              </li>
              <li className="flex items-start">
                <CheckCircle2 className="text-green-500 h-5 w-5 mr-2 mt-0.5 flex-shrink-0" />
                <span>Brand partnership tier</span>
              </li>
            </ul>
          </div>
          
          <div className="rounded-lg border border-blue-500/20 bg-black/30 p-6">
            <h3 className="text-xl font-semibold text-white mt-0">Referral Bonuses</h3>
            <p className="mt-2">Earn additional income by referring other creators to BeanX:</p>
            <ul className="space-y-2 mt-4">
              <li className="flex items-start">
                <CheckCircle2 className="text-green-500 h-5 w-5 mr-2 mt-0.5 flex-shrink-0" />
                <span>10% commission on your referrals' earnings for life</span>
              </li>
              <li className="flex items-start">
                <CheckCircle2 className="text-green-500 h-5 w-5 mr-2 mt-0.5 flex-shrink-0" />
                <span>Tiered bonus structure for high-performing referrals</span>
              </li>
              <li className="flex items-start">
                <CheckCircle2 className="text-green-500 h-5 w-5 mr-2 mt-0.5 flex-shrink-0" />
                <span>Special promotions for affiliate partners</span>
              </li>
            </ul>
          </div>
        </div>
        
        <h2 className="mt-10 text-2xl font-bold">Estimate Your Earnings</h2>
        <p>While rates vary, here's a general guideline of what you can expect to earn based on video performance:</p>
        
        <div className="mt-6 overflow-x-auto">
          <table className="min-w-full border border-gray-700 rounded-lg">
            <thead>
              <tr className="bg-gray-800">
                <th className="py-3 px-4 text-left">Platform</th>
                <th className="py-3 px-4 text-left">Average Rate (per 1K views)</th>
                <th className="py-3 px-4 text-left">Potential Monthly Earnings*</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-gray-700">
                <td className="py-3 px-4">YouTube</td>
                <td className="py-3 px-4">$3.00 - $5.00</td>
                <td className="py-3 px-4">$300 - $1,500</td>
              </tr>
              <tr className="border-t border-gray-700 bg-gray-900">
                <td className="py-3 px-4">TikTok</td>
                <td className="py-3 px-4">$2.50 - $4.50</td>
                <td className="py-3 px-4">$250 - $1,350</td>
              </tr>
              <tr className="border-t border-gray-700">
                <td className="py-3 px-4">Instagram</td>
                <td className="py-3 px-4">$2.00 - $4.00</td>
                <td className="py-3 px-4">$200 - $1,200</td>
              </tr>
              <tr className="border-t border-gray-700 bg-gray-900">
                <td className="py-3 px-4">Twitter</td>
                <td className="py-3 px-4">$1.50 - $3.50</td>
                <td className="py-3 px-4">$150 - $1,050</td>
              </tr>
            </tbody>
          </table>
        </div>
        
        <p className="text-sm mt-4">*Based on 100K-300K monthly views. Actual earnings may vary based on content quality, viewer demographics, and engagement levels.</p>
        
        <h2 className="mt-10 text-2xl font-bold">Cashout Options</h2>
        <p>Cash out your earnings once you reach the minimum threshold of $50 through any of these methods:</p>
        
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="border border-gray-700 rounded-lg p-4 text-center bg-black/20 hover:bg-black/40 transition-colors">
            <h3 className="font-semibold text-lg mt-0">PayPal</h3>
            <p className="text-sm">1-2 business days<br />No fees</p>
          </div>
          <div className="border border-gray-700 rounded-lg p-4 text-center bg-black/20 hover:bg-black/40 transition-colors">
            <h3 className="font-semibold text-lg mt-0">Bank Transfer</h3>
            <p className="text-sm">2-3 business days<br />$2 fee for int'l transfers</p>
          </div>
          <div className="border border-gray-700 rounded-lg p-4 text-center bg-black/20 hover:bg-black/40 transition-colors">
            <h3 className="font-semibold text-lg mt-0">Cryptocurrency</h3>
            <p className="text-sm">Same day processing<br />Network fees apply</p>
          </div>
          <div className="border border-gray-700 rounded-lg p-4 text-center bg-black/20 hover:bg-black/40 transition-colors">
            <h3 className="font-semibold text-lg mt-0">Casino Transfer</h3>
            <p className="text-sm">Instant<br />No fees</p>
          </div>
        </div>
        
        <div className="mt-10 p-6 bg-blue-900/20 rounded-lg border border-blue-500/30 flex flex-col md:flex-row items-center justify-between">
          <div>
            <h3 className="text-xl font-semibold text-white mt-0">Ready to Start Earning?</h3>
            <p className="mb-0">Join BeanX today and turn your video content into a steady income stream.</p>
          </div>
        </div>
      </div>
    </FooterPageLayout>
  );
}