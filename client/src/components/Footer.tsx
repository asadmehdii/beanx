import React from 'react';
import { Link } from 'wouter';
import { Facebook, Twitter, Instagram, Youtube, Linkedin, HelpCircle, Info } from 'lucide-react';

export default function Footer() {
  const footerLinks = [
    {
      title: 'Company',
      links: [
        { label: 'About Us', href: '/about-us' },
        { label: 'FAQ', href: '/faq' },
        { label: 'Terms of Service', href: '/terms-of-service' },
        { label: 'Privacy Policy', href: '/privacy-policy' }
      ]
    },
    {
      title: 'Resources',
      links: [
        { label: 'How It Works', href: '/how-it-works' },
        { label: 'Blog', href: '/blog' },
        { label: 'Support', href: '/support' }
      ]
    },
    {
      title: 'Partners',
      links: [
        { label: 'Brand Partners', href: '/brand-partners' },
        { label: 'Success Stories', href: '/success-stories' }
      ]
    }
  ];

  return (
    <footer className="bg-gray-900 border-t border-gray-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          <div>
            <h3 className="text-white font-semibold mb-4">BeanX</h3>
            <div className="flex space-x-4">
              <a href="https://facebook.com" className="text-gray-400 hover:text-blue-400">
                <Facebook size={20} />
              </a>
              <a href="https://twitter.com" className="text-gray-400 hover:text-blue-400">
                <Twitter size={20} />
              </a>
              <a href="https://instagram.com" className="text-gray-400 hover:text-pink-400">
                <Instagram size={20} />
              </a>
              <a href="https://youtube.com" className="text-gray-400 hover:text-red-500">
                <Youtube size={20} />
              </a>
              <a href="https://linkedin.com" className="text-gray-400 hover:text-blue-600">
                <Linkedin size={20} />
              </a>
            </div>
          </div>

          {footerLinks.map((section) => (
            <div key={section.title}>
              <h3 className="text-white font-semibold mb-4">{section.title}</h3>
              <ul className="space-y-2">
                {section.links.map((link) => (
                  <li key={link.href}>
                    <Link to={link.href} className="text-gray-400 hover:text-white transition-colors cursor-pointer">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-8 pt-8 border-t border-gray-800 text-center text-gray-400">
          <div className="flex flex-col md:flex-row justify-between items-center space-y-4 md:space-y-0">
            <div className="text-gray-400 text-sm">
              © {new Date().getFullYear()} BeanX. All rights reserved.
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}