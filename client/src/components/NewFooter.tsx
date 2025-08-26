import React from 'react';
import { Link } from 'wouter';
import { Facebook, Twitter, Instagram, Youtube, Linkedin } from 'lucide-react';

export default function NewFooter() {
  const footerLinks = [
    {
      title: 'Company',
      links: [
        { label: 'About Us', href: '/about-us' },
        { label: 'FAQ', href: '/faq' },
        { label: 'Terms of Service', href: '/terms-of-service' },
        { label: 'Privacy Policy', href: '/privacy-policy' },
        { label: 'Account Deletion', href: '/account-deletion' }
      ]
    },
    {
      title: 'Resources',
      links: [
        { label: 'How It Works', href: '/how-it-works' },
        { label: 'Support', href: '/support' }
      ]
    },
    {
      title: 'Partners',
      links: [
        { label: 'Brand Partners', href: '/brand-partners' }
      ]
    }
  ];

  return (
    <footer className="footer-container border-t border-gray-800">
      <div className="footer-content max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          <div>
            <div className="mb-4">
              <Link href="/">
                <img src="/beanxlogo.png" alt="BeanX" className="h-10 w-auto mb-4" style={{ filter: "drop-shadow(0 0 8px #00D0FF)" }} />
              </Link>
            </div>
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
                    <Link href={link.href}>
                      <span className="text-gray-400 hover:text-white transition-colors cursor-pointer">
                        {link.label}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-8 pt-8 border-t border-gray-800 text-center text-gray-400">
          <p>&copy; {new Date().getFullYear()} BeanX. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}