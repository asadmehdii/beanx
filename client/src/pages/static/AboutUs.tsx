import React from 'react';
import { StaticPageLayout } from '@/components/StaticPageLayout';
import { motion } from 'framer-motion';

const features = [
  {
    title: "Creator-First Platform",
    description: "We put creators first, providing tools and features that help you maximize your content's potential while maintaining creative control."
  },
  {
    title: "Brand Partnerships",
    description: "Access a curated network of premium brands looking to collaborate with content creators like you."
  },
  {
    title: "Advanced Analytics",
    description: "Track your performance with detailed analytics and insights to optimize your content strategy."
  },
  {
    title: "Secure Payments",
    description: "Reliable and transparent payment system with multiple payout options and real-time earnings tracking."
  }
];

export default function AboutUs() {
  return (
    <StaticPageLayout
      title="About BeanX"
      description="Empowering creators to monetize their content through innovative brand partnerships."
    >
      <div className="space-y-12">
        <section className="space-y-6">
          <h2 className="text-2xl md:text-3xl font-bold text-white">Our Mission</h2>
          <p className="text-gray-300 text-lg">
            At BeanX, we're revolutionizing how content creators monetize their work. Our platform 
            bridges the gap between creators and brands, making it easier than ever to generate 
            revenue while maintaining creative freedom.
          </p>
        </section>

        <section className="space-y-6">
          <h2 className="text-2xl md:text-3xl font-bold text-white">What We Offer</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {features.map((feature, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                className="bg-gray-900 border border-gray-800 rounded-lg p-6 hover:border-beanxBlue transition-colors"
              >
                <h3 className="text-xl font-semibold text-white mb-3">{feature.title}</h3>
                <p className="text-gray-300">{feature.description}</p>
              </motion.div>
            ))}
          </div>
        </section>

        <section className="space-y-6">
          <h2 className="text-2xl md:text-3xl font-bold text-white">Join Our Community</h2>
          <p className="text-gray-300 text-lg">
            Whether you're a seasoned creator or just starting out, BeanX provides the tools and 
            support you need to succeed. Join thousands of creators who are already monetizing 
            their content with our platform.
          </p>
          <div className="flex justify-center">
            <a
              href="/auth"
              className="inline-flex items-center px-6 py-3 rounded-lg bg-beanxBlue text-white font-medium hover:bg-opacity-90 transition-colors focus:outline-none focus:ring-2 focus:ring-beanxBlue focus:ring-opacity-50"
            >
              Get Started
            </a>
          </div>
        </section>
      </div>
    </StaticPageLayout>
  );
}