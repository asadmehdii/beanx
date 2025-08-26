import FooterPageLayout from "@/components/FooterPageLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

// Sample brand data
const brands = [
  {
    id: 1,
    name: "Stake",
    logoUrl: "https://stake.games/_nuxt/img/logo.6f0e9cb.svg",
    category: "Gaming",
    description: "Leading crypto casino and sports betting platform with thousands of games and betting markets."
  },
  {
    id: 2,
    name: "RocketX",
    logoUrl: "https://cryptologos.cc/logos/rocket-pool-rpl-logo.png",
    category: "Financial Services",
    description: "Next-generation decentralized financial services platform with innovative crypto solutions."
  },
  {
    id: 3,
    name: "Bettilt",
    logoUrl: "https://m.bettilt4.com/images/bettilt-logo.png",
    category: "Sports Betting",
    description: "Trusted sports betting platform with competitive odds and extensive market coverage."
  },
  {
    id: 4,
    name: "VelocityX",
    logoUrl: "https://cdn-icons-png.flaticon.com/512/5315/5315172.png",
    category: "Technology",
    description: "Cutting-edge tech innovations driving the future of digital experiences."
  },
  {
    id: 5,
    name: "CyberShield",
    logoUrl: "https://cdn-icons-png.flaticon.com/512/2092/2092663.png",
    category: "Cybersecurity",
    description: "Advanced protection for your digital assets with state-of-the-art security protocols."
  },
  {
    id: 6,
    name: "OmegaTech",
    logoUrl: "https://cdn-icons-png.flaticon.com/512/6295/6295417.png",
    category: "Technology",
    description: "Pioneering solutions for tomorrow's technological challenges with innovative approaches."
  }
];

export default function BrandPartners() {
  return (
    <FooterPageLayout title="Our Brand Partners">
      <div className="p-8 text-white max-w-4xl mx-auto">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
          <div className="bg-gray-800 p-4 rounded-xl text-center">
            <img src="/logos/loreal.png" alt="L'Oréal" className="mx-auto mb-2 h-12" />
            <p>L'Oréal</p>
          </div>
          {/* Add more brand cards as needed */}
        </div>
      </div>
    </FooterPageLayout>
  );
}
