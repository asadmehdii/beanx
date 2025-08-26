import React from 'react';
import { StaticPageLayout } from '@/components/StaticPageLayout';
import { motion } from 'framer-motion';

const sections = [
  {
    title: "Information We Collect",
    content: [
      "Personal information (name, email, payment details)",
      "Content you upload and publish",
      "Usage data and analytics",
      "Device and browser information"
    ]
  },
  {
    title: "How We Use Your Information",
    content: [
      "To provide and improve our services",
      "To process payments and earnings",
      "To communicate with you about your account",
      "To analyze and optimize platform performance"
    ]
  },
  {
    title: "Data Security",
    content: [
      "We implement industry-standard security measures",
      "Your data is encrypted in transit and at rest",
      "Regular security audits and updates",
      "Limited access to personal information"
    ]
  },
  {
    title: "Your Rights",
    content: [
      "Access your personal data",
      "Request data correction or deletion",
      "Opt-out of marketing communications",
      "Export your data"
    ]
  }
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.15
    }
  }
};

const sectionVariants = {
  hidden: { opacity: 0, y: 30 },
  visible: { 
    opacity: 1, 
    y: 0,
    transition: { duration: 0.6, ease: "easeOut" }
  }
};

const listItemVariants = {
  hidden: { opacity: 0, x: -10 },
  visible: { 
    opacity: 1, 
    x: 0,
    transition: { duration: 0.4 }
  }
};

export default function PrivacyPolicy() {
  return (
    <StaticPageLayout
      title="Privacy Policy"
      description="Learn how we collect, use, and protect your personal information."
    >
      <motion.div 
        className="space-y-12"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        <motion.section 
          className="space-y-6"
          variants={sectionVariants}
        >
          <p className="text-gray-300 text-lg leading-relaxed">
            At BeanX, we take your privacy seriously. This policy outlines how we collect, use, 
            and protect your personal information when you use our platform.
          </p>
        </motion.section>

        {sections.map((section, index) => (
          <motion.section
            key={index}
            variants={sectionVariants}
            className="space-y-6"
          >
            <h2 
              className="text-2xl md:text-3xl font-bold text-cyan-400 border-b border-cyan-900/40 pb-3"
              style={{ textShadow: '0 0 8px rgba(0, 229, 255, 0.3)' }}
            >
              {section.title}
            </h2>
            <div 
              className="backdrop-blur-md bg-gray-900/50 rounded-2xl p-8 border border-gray-800/60 shadow-lg"
              style={{ boxShadow: '0 8px 32px rgba(0, 0, 0, 0.2), inset 0 2px 4px 0 rgba(255, 255, 255, 0.05)' }}
            >
              <motion.ul 
                className="space-y-4"
                variants={{
                  visible: {
                    transition: {
                      staggerChildren: 0.1
                    }
                  }
                }}
              >
                {section.content.map((item, itemIndex) => (
                  <motion.li 
                    key={itemIndex} 
                    className="flex items-start"
                    variants={listItemVariants}
                  >
                    <span className="text-cyan-400 mr-3 text-xl">•</span>
                    <span className="text-gray-300 text-lg">{item}</span>
                  </motion.li>
                ))}
              </motion.ul>
            </div>
          </motion.section>
        ))}

        <motion.section
          className="space-y-6"
          variants={sectionVariants}
        >
          <h2 
            className="text-2xl md:text-3xl font-bold text-cyan-400 border-b border-cyan-900/40 pb-3"
            style={{ textShadow: '0 0 8px rgba(0, 229, 255, 0.3)' }}
          >
            Contact Us
          </h2>
          <div 
            className="backdrop-blur-md bg-gray-900/50 rounded-2xl p-8 border border-gray-800/60 shadow-lg"
            style={{ boxShadow: '0 8px 32px rgba(0, 0, 0, 0.2), inset 0 2px 4px 0 rgba(255, 255, 255, 0.05)' }}
          >
            <p className="text-gray-300 text-lg leading-relaxed">
              If you have any questions about our privacy policy or how we handle your data, 
              please contact our privacy team at <a href="mailto:privacy@beanx.com" className="text-cyan-400 hover:text-cyan-300 transition-colors underline">privacy@beanx.com</a>
            </p>
          </div>
        </motion.section>
      </motion.div>
    </StaticPageLayout>
  );
}