import React from 'react';
import { StaticPageLayout } from '@/components/StaticPageLayout';
import { motion } from 'framer-motion';

const sections = [
  {
    title: "Acceptance of Terms",
    content: "By accessing or using BeanX, you agree to be bound by these Terms of Service. If you do not agree to these terms, please do not use our platform."
  },
  {
    title: "User Responsibilities",
    content: [
      "Provide accurate account information",
      "Maintain the security of your account",
      "Comply with all applicable laws",
      "Respect intellectual property rights"
    ]
  },
  {
    title: "Content Guidelines",
    content: [
      "No illegal or harmful content",
      "No copyright infringement",
      "No spam or misleading content",
      "No harassment or abuse"
    ]
  },
  {
    title: "Payment Terms",
    content: [
      "Earnings are calculated based on platform metrics",
      "Minimum payout threshold applies",
      "Payment processing may take 3-5 business days",
      "Tax reporting is the creator's responsibility"
    ]
  },
  {
    title: "Termination",
    content: "We reserve the right to suspend or terminate accounts that violate our terms or engage in fraudulent activity. You may terminate your account at any time."
  }
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.2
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

export default function TermsOfService() {
  return (
    <StaticPageLayout
      title="Terms of Service"
      description="Please read these terms carefully before using our platform."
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
          <p className="text-gray-300 text-lg">
            These Terms of Service govern your use of BeanX. By using our platform, you agree to 
            these terms and our Privacy Policy.
          </p>
        </motion.section>

        {sections.map((section, index) => (
          <motion.section
            key={index}
            variants={sectionVariants}
            className="space-y-6"
          >
            <h2 className="text-2xl md:text-3xl font-bold text-cyan-400 border-b border-cyan-900/40 pb-3"
                style={{ textShadow: '0 0 8px rgba(0, 229, 255, 0.3)' }}>
              {section.title}
            </h2>
            <div className="backdrop-blur-md bg-gray-900/50 rounded-2xl p-8 border border-gray-800/60 shadow-lg"
                 style={{ boxShadow: '0 8px 32px rgba(0, 0, 0, 0.2), inset 0 2px 4px 0 rgba(255, 255, 255, 0.05)' }}>
              {Array.isArray(section.content) ? (
                <ul className="space-y-4">
                  {section.content.map((item, itemIndex) => (
                    <motion.li 
                      key={itemIndex} 
                      className="flex items-start"
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.3, delay: 0.1 * itemIndex }}
                    >
                      <span className="text-cyan-400 mr-3 text-xl">•</span>
                      <span className="text-gray-300 text-lg">{item}</span>
                    </motion.li>
                  ))}
                </ul>
              ) : (
                <p className="text-gray-300 text-lg leading-relaxed">{section.content}</p>
              )}
            </div>
          </motion.section>
        ))}

        <motion.section
          className="space-y-6"
          variants={sectionVariants}
        >
          <h2 className="text-2xl md:text-3xl font-bold text-cyan-400 border-b border-cyan-900/40 pb-3"
              style={{ textShadow: '0 0 8px rgba(0, 229, 255, 0.3)' }}>
            Contact
          </h2>
          <div className="backdrop-blur-md bg-gray-900/50 rounded-2xl p-8 border border-gray-800/60 shadow-lg"
               style={{ boxShadow: '0 8px 32px rgba(0, 0, 0, 0.2), inset 0 2px 4px 0 rgba(255, 255, 255, 0.05)' }}>
            <p className="text-gray-300 text-lg">
              If you have any questions about these terms, please contact us at <a href="mailto:legal@beanx.com" className="text-cyan-400 hover:text-cyan-300 transition-colors underline">legal@beanx.com</a>
            </p>
          </div>
        </motion.section>
      </motion.div>
    </StaticPageLayout>
  );
}