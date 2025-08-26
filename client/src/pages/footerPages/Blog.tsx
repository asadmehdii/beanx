import React from 'react';
import { StaticPageLayout } from '@/components/StaticPageLayout';
import { motion } from 'framer-motion';
import { Calendar, Clock, ArrowRight } from 'lucide-react';

const articles = [
  {
    title: "Maximizing Your Content Revenue in 2024",
    excerpt: "Learn the latest strategies for monetizing your content across multiple platforms.",
    date: "March 15, 2024",
    readTime: "5 min read",
    image: "https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?w=800&auto=format&fit=crop&q=60"
  },
  {
    title: "The Future of Brand Partnerships",
    excerpt: "Discover how brand overlays are revolutionizing content monetization.",
    date: "March 10, 2024",
    readTime: "4 min read",
    image: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800&auto=format&fit=crop&q=60"
  },
  {
    title: "Top 10 Tips for Content Creators",
    excerpt: "Essential tips to grow your audience and increase engagement.",
    date: "March 5, 2024",
    readTime: "6 min read",
    image: "https://images.unsplash.com/photo-1611162616305-c69b3fa7fbe0?w=800&auto=format&fit=crop&q=60"
  },
  {
    title: "Understanding Analytics for Creators",
    excerpt: "A comprehensive guide to tracking and optimizing your content performance.",
    date: "February 28, 2024",
    readTime: "7 min read",
    image: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800&auto=format&fit=crop&q=60"
  }
];

export default function Blog() {
  return (
    <StaticPageLayout
      title="Blog"
      description="Latest insights, tips, and updates for content creators."
    >
      <div className="space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {articles.map((article, index) => (
            <motion.article
              key={index}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
              className="bg-gray-900 border border-gray-800 rounded-lg overflow-hidden hover:border-beanxBlue transition-colors"
            >
              <div className="aspect-video relative overflow-hidden">
                <img
                  src={article.image}
                  alt={article.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 space-y-4">
                <div className="flex items-center gap-4 text-sm text-gray-400">
                  <div className="flex items-center gap-1">
                    <Calendar className="w-4 h-4" />
                    <span>{article.date}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    <span>{article.readTime}</span>
                  </div>
                </div>
                <h3 className="text-xl font-semibold text-white">{article.title}</h3>
                <p className="text-gray-300">{article.excerpt}</p>
                <a
                  href="#"
                  className="inline-flex items-center text-beanxBlue hover:text-opacity-80 transition-colors"
                >
                  Read More
                  <ArrowRight className="w-4 h-4 ml-1" />
                </a>
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </StaticPageLayout>
  );
}