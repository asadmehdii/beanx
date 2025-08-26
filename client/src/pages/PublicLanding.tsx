import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Helmet } from "react-helmet";
import { 
  Upload, 
  CheckCircle2, 
  TrendingUp,
  DollarSign,
  Users,
  BarChart3,
  ArrowRight,
  ChevronRight
} from "lucide-react";
import { motion } from "framer-motion";
// Suppression de l'import CSS qui cause l'erreur

// Animation variants for staggered animations
const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.2
    }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: { 
    opacity: 1, 
    y: 0,
    transition: {
      duration: 0.5,
      ease: "easeOut"
    }
  }
};

export default function PublicLanding() {
  const [, navigate] = useLocation();

  const paidToCreatorsValue = (import.meta.env.VITE_LANDING_PAID_TO_CREATORS as string) || "$20K+";

  // Steps for the "How it works" section
  const steps = [
    {
      icon: <Upload className="h-6 w-6 text-blue-400" />,
      title: "Upload",
      description: "Upload your video content through our simple interface."
    },
    {
      icon: <CheckCircle2 className="h-6 w-6 text-green-400" />,
      title: "AI Check & Overlay",
      description: "Our AI validates your content and applies sponsor overlays."
    },
    {
      icon: <TrendingUp className="h-6 w-6 text-purple-400" />,
      title: "Publish & Earn",
      description: "Publish your enhanced video and start earning revenue."
    }
  ];

  // Stats for the stats section
  const stats = [
    {
      icon: <BarChart3 className="h-8 w-8 text-blue-400" />,
      value: "+48M",
      label: "Views Generated"
    },
    {
      icon: <Users className="h-8 w-8 text-green-400" />,
      value: "500+",
      label: "Top Creators Onboarded"
    },
    {
      icon: <DollarSign className="h-8 w-8 text-purple-400" />,
      value: paidToCreatorsValue,
      label: "Paid to Creators"
    }
  ];

  return (
    <>
      <Helmet>
        <title>BeanX - Monetize your videos instantly</title>
        <meta name="description" content="Upload your video, AI validates content, sponsor overlay is applied, you earn." />
        <meta property="og:title" content="BeanX - Monetize your videos instantly" />
        <meta property="og:description" content="Upload your video, AI validates content, sponsor overlay is applied, you earn." />
        <meta property="og:type" content="website" />
      </Helmet>

      <div className="bg-black text-white">
        {/* Hero Section */}
        <section className="relative overflow-hidden">
          {/* Background gradient */}
          <div className="absolute inset-0 bg-gradient-to-b from-blue-900/20 to-transparent pointer-events-none" />
          
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-16 md:pt-32 md:pb-24 relative z-10">
            <motion.div 
              className="text-center max-w-3xl mx-auto"
              initial="hidden"
              animate="show"
              variants={containerVariants}
            >
              <motion.h1 
                className="text-4xl md:text-6xl font-bold mb-6 bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-500"
                variants={itemVariants}
              >
                Monetize your videos instantly.
              </motion.h1>
              
              <motion.p 
                className="text-xl md:text-2xl text-gray-300 mb-8"
                variants={itemVariants}
              >
                Upload your video, AI validates content, sponsor overlay is applied, you earn.
              </motion.p>
              
              <motion.div variants={itemVariants}>
                <Button 
                  onClick={() => navigate("/register")} 
                  className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-6 rounded-2xl text-lg font-medium transition-transform duration-200 hover:translate-y-[-1px] hover:ring-1 hover:ring-primary/20"
                >
                  Get Started <ChevronRight className="ml-2 h-5 w-5" />
                </Button>
              </motion.div>
            </motion.div>
            
            {/* Dashboard Preview */}
            <motion.div 
              className="mt-16 relative"
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5, duration: 0.8 }}
            >
              <div className="bg-gray-900/80 border border-gray-800 rounded-2xl shadow-2xl overflow-hidden backdrop-blur-sm">
                <div className="p-4 border-b border-gray-800 flex items-center">
                  <div className="flex space-x-2">
                    <div className="w-3 h-3 rounded-full bg-red-500"></div>
                    <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
                    <div className="w-3 h-3 rounded-full bg-green-500"></div>
                  </div>
                  <div className="mx-auto text-gray-400 text-sm">BeanX Dashboard</div>
                </div>
                <div className="p-6">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                    <div className="bg-gray-800/50 rounded-xl p-4 border border-gray-700">
                      <div className="text-gray-400 text-sm">Total Views</div>
                      <div className="text-2xl font-bold text-white">248,392</div>
                    </div>
                    <div className="bg-gray-800/50 rounded-xl p-4 border border-gray-700">
                      <div className="text-gray-400 text-sm">Earnings</div>
                      <div className="text-2xl font-bold text-green-400">$150.33</div>
                    </div>
                    <div className="bg-gray-800/50 rounded-xl p-4 border border-gray-700">
                      <div className="text-gray-400 text-sm">Videos Published</div>
                      <div className="text-2xl font-bold text-white">12</div>
                    </div>
                  </div>
                  <div className="bg-gray-800/30 h-48 rounded-xl border border-gray-700 flex items-center justify-center">
                    <div className="text-gray-500">Dashboard Analytics Preview</div>
                  </div>
                </div>
              </div>
              
              {/* Decorative elements */}
              <div className="absolute -top-6 -right-6 w-32 h-32 bg-blue-500/20 rounded-full blur-3xl"></div>
              <div className="absolute -bottom-8 -left-8 w-40 h-40 bg-purple-500/20 rounded-full blur-3xl"></div>
            </motion.div>
          </div>
        </section>

        {/* How It Works Section */}
        <section className="py-16 md:py-24 relative overflow-hidden animated-bg">
          <div className="floating-element"></div>
          <div className="floating-element"></div>
          <div className="floating-element"></div>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold mb-4">How It Works</h2>
              <p className="text-gray-400 max-w-2xl mx-auto">Our streamlined process makes it easy to monetize your content in just three simple steps.</p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {steps.map((step, index) => (
                <motion.div
                  key={index}
                  className="bg-gray-800/50 rounded-2xl p-6 border border-gray-700 backdrop-blur-sm"
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1, duration: 0.5 }}
                  viewport={{ once: true }}
                >
                  <div className="bg-gray-700/50 rounded-xl w-12 h-12 flex items-center justify-center mb-4">
                    {step.icon}
                  </div>
                  <h3 className="text-xl font-semibold mb-2">{step.title}</h3>
                  <p className="text-gray-400">{step.description}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* For Sponsors Section */}
        <section className="py-16 md:py-24 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-blue-950/60 via-gray-900 to-purple-950/40 z-0"></div>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold mb-4">For Sponsors</h2>
              <p className="text-gray-300 max-w-2xl mx-auto">
                Reach your target audience with AI-powered brand safety and detailed analytics.
              </p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
              <motion.div
                className="space-y-6"
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6 }}
                viewport={{ once: true }}
              >
                <h3 className="text-2xl font-bold">Boost your brand with targeted overlays</h3>
                <p className="text-gray-300">
                  Our platform connects your brand with relevant content creators, ensuring your message reaches the right audience.
                </p>
                <ul className="space-y-2">
                  <li className="flex items-center">
                    <CheckCircle2 className="h-5 w-5 text-green-400 mr-2" />
                    <span>Targeted demographic reach</span>
                  </li>
                  <li className="flex items-center">
                    <CheckCircle2 className="h-5 w-5 text-green-400 mr-2" />
                    <span>AI-powered content matching</span>
                  </li>
                  <li className="flex items-center">
                    <CheckCircle2 className="h-5 w-5 text-green-400 mr-2" />
                    <span>Detailed performance metrics</span>
                  </li>
                </ul>
                <Button 
                  className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white rounded-xl shadow-md hover:shadow-lg transition-all duration-200 hover:translate-y-[-1px]"
                  onClick={() => window.location.href = "mailto:sponsors@beanx.com"}
                >
                  Contact Us <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </motion.div>
              
              <motion.div
                className="relative"
                initial={{ opacity: 0, x: 20 }}
                whileInView={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6, delay: 0.2 }}
                viewport={{ once: true }}
              >
                <div className="bg-gray-800/40 backdrop-blur-sm rounded-2xl border border-blue-500/20 p-6 shadow-[0_8px_30px_rgb(0,0,0,0.12)]">
                  <div className="grid grid-cols-2 gap-4 mb-6">
                    <Card className="bg-gray-800/50 border-blue-500/20 relative overflow-hidden rounded-xl">
                      <div className="absolute top-0 right-0 w-16 h-16 bg-blue-500/10 rounded-full -translate-y-1/2 translate-x-1/2"></div>
                      <CardContent className="p-4 relative">
                        <div className="text-sm text-gray-400">Brand Visibility</div>
                        <div className="flex items-center gap-2 mt-1">
                          <TrendingUp className="h-5 w-5 text-blue-400" />
                          <div className="text-2xl font-bold">Boost</div>
                        </div>
                      </CardContent>
                    </Card>
                    <Card className="bg-gray-800/50 border-purple-500/20 relative overflow-hidden rounded-xl">
                      <div className="absolute top-0 left-0 w-16 h-16 bg-purple-500/10 rounded-full -translate-y-1/2 -translate-x-1/2"></div>
                      <CardContent className="p-4 relative">
                        <div className="text-sm text-gray-400">Avg. ROI</div>
                        <div className="flex items-center gap-2 mt-1">
                          <BarChart3 className="h-5 w-5 text-purple-400" />
                          <div className="text-2xl font-bold">Boost</div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                  
                  <div className="space-y-4">
                    <div className="flex items-center">
                      <CheckCircle2 className="h-5 w-5 text-green-400 mr-3" />
                      <span>AI-powered brand safety</span>
                    </div>
                    <div className="flex items-center">
                      <CheckCircle2 className="h-5 w-5 text-green-400 mr-3" />
                      <span>Targeted audience demographics</span>
                    </div>
                    <div className="flex items-center">
                      <CheckCircle2 className="h-5 w-5 text-green-400 mr-3" />
                      <span>Detailed performance analytics</span>
                    </div>
                    <div className="flex items-center">
                      <CheckCircle2 className="h-5 w-5 text-green-400 mr-3" />
                      <span>Custom overlay design</span>
                    </div>
                  </div>
                </div>
                
                {/* Decorative elements */}
                <div className="absolute -top-4 -right-4 w-24 h-24 bg-blue-600/20 rounded-full blur-2xl"></div>
                <div className="absolute -bottom-4 -left-4 w-24 h-24 bg-purple-600/20 rounded-full blur-2xl"></div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Stats Section */}
        <section className="py-16 md:py-24 relative overflow-hidden animated-bg">
          <div className="floating-element"></div>
          <div className="floating-element"></div>
          <div className="floating-element"></div>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold mb-4">Platform Stats</h2>
              <p className="text-gray-400 max-w-2xl mx-auto">Join hundreds of creators already monetizing their content.</p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {stats.map((stat, index) => (
                <motion.div
                  key={index}
                  className="bg-gray-800/50 rounded-2xl p-8 border border-gray-700 text-center backdrop-blur-sm"
                  initial={{ opacity: 0, scale: 0.9 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  transition={{ delay: index * 0.1, duration: 0.5 }}
                  viewport={{ once: true }}
                >
                  <div className="bg-gray-700/50 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
                    {stat.icon}
                  </div>
                  <div className="text-4xl font-bold mb-2">{stat.value}</div>
                  <div className="text-gray-400">{stat.label}</div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-16 md:py-24 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-blue-950/60 via-gray-900 to-purple-950/40 z-0"></div>
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              viewport={{ once: true }}
              className="bg-gray-800/30 backdrop-blur-sm rounded-3xl p-12 border border-blue-500/20 shadow-[0_8px_30px_rgb(0,0,0,0.12)]"
            >
              <h2 className="text-3xl md:text-4xl font-bold mb-4">Ready to start earning?</h2>
              <p className="text-xl text-gray-300 mb-8 max-w-2xl mx-auto">
                Join our platform today and turn your content into a revenue stream with our AI-powered monetization tools.
              </p>
              <Button 
                onClick={() => navigate("/register")} 
                className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white px-8 py-6 rounded-xl text-lg font-medium transition-all duration-200 hover:translate-y-[-1px] hover:shadow-lg"
              >
                Get Started <ChevronRight className="ml-2 h-5 w-5" />
              </Button>
              
              {/* Decorative elements */}
              <div className="absolute -top-4 -right-8 w-32 h-32 bg-blue-600/20 rounded-full blur-2xl -z-10"></div>
              <div className="absolute -bottom-4 -left-8 w-32 h-32 bg-purple-600/20 rounded-full blur-2xl -z-10"></div>
            </motion.div>
          </div>
        </section>
      </div>
    </>
  );
} 