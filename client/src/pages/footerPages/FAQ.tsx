import React from 'react';
import { StaticPageLayout } from '@/components/StaticPageLayout';
import { FAQSection } from '@/components/FAQSection';
import { motion } from 'framer-motion';

const faqItems = [
  {
    question: "What is BeanX?",
    answer: "BeanX is a platform that allows content creators to monetize their videos by adding branded overlays. We help creators earn revenue while maintaining their content's authenticity."
  },
  {
    question: "How does BeanX work?",
    answer: "Simply upload your video, choose from our selection of brand overlays, and publish. When viewers watch your content, you earn revenue based on engagement and views."
  },
  {
    question: "How much can I earn?",
    answer: "Earnings vary based on video performance, engagement rates, and the brands you work with. We provide transparent analytics to track your revenue in real-time."
  },
  {
    question: "Is my content safe?",
    answer: "Yes, we take content security seriously. Your original videos remain your property, and we only add non-intrusive brand overlays that don't affect your content's quality."
  },
  {
    question: "How do I get paid?",
    answer: "We offer multiple payment methods including direct bank transfer, PayPal, and cryptocurrency. Payments are processed monthly once you reach the minimum threshold."
  },
  {
    question: "Can I choose which brands to work with?",
    answer: "Yes, you have full control over which brand overlays appear on your content. You can browse our brand catalog and select the ones that best match your audience."
  }
];

export default function FAQ() {
  return (
    <StaticPageLayout 
      title="Frequently Asked Questions"
      description="Find answers to common questions about BeanX and how we help creators monetize their content."
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
        className="glassmorphism p-8 md:p-10"
      >
        <FAQSection items={faqItems} title="Common Questions" />
      </motion.div>
    </StaticPageLayout>
  );
}
