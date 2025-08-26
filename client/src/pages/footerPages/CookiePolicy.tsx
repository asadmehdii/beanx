import React from 'react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

export default function CookiePolicy() {
  return (
    <div className="flex flex-col min-h-screen bg-gray-950">
      <Header />
      <main className="flex-grow container mx-auto py-12 px-4">
        <h1 className="text-3xl font-bold text-white mb-8">Cookie Policy</h1>
        
        <div className="bg-gray-900 p-8 rounded-lg">
          <p className="text-lg text-gray-300 mb-8">
            BeanX uses cookies to enhance your browsing experience. Please review our Cookie Policy below.
          </p>
          
          <div className="space-y-8">
            <section>
              <h2 className="text-xl text-blue-400 font-semibold mb-3">What Are Cookies</h2>
              <p className="text-gray-300">
                Cookies are small text files that are placed on your computer or mobile device when you visit 
                a website. They are widely used to make websites work more efficiently and provide information 
                to the website owners.
              </p>
            </section>
            
            <section>
              <h2 className="text-xl text-blue-400 font-semibold mb-3">How We Use Cookies</h2>
              <p className="text-gray-300 mb-2">BeanX uses cookies for several purposes, including:</p>
              <ul className="list-disc pl-6 text-gray-300 space-y-1">
                <li>Essential cookies: These are necessary for the website to function properly.</li>
                <li>Analytics cookies: These help us understand how visitors interact with our website.</li>
                <li>Preference cookies: These remember your settings and preferences.</li>
                <li>Authentication cookies: These recognize you when you return to our site and keep you logged in.</li>
              </ul>
            </section>
            
            <section>
              <h2 className="text-xl text-blue-400 font-semibold mb-3">Types of Cookies We Use</h2>
              <p className="text-gray-300">
                We use both session cookies, which expire when you close your browser, and persistent cookies, 
                which stay on your device until deleted. Session cookies help us track your actions during a 
                single browsing session, while persistent cookies enable us to remember your preferences or 
                actions across multiple visits.
              </p>
            </section>
            
            <section>
              <h2 className="text-xl text-blue-400 font-semibold mb-3">Third-Party Cookies</h2>
              <p className="text-gray-300">
                Some cookies are placed by third parties on our behalf. These include analytics providers 
                (such as Google Analytics) and social media platforms (such as Facebook, Twitter, and YouTube) 
                that we use to improve our services and provide integrated features.
              </p>
            </section>
            
            <section>
              <h2 className="text-xl text-blue-400 font-semibold mb-3">Cookie Management</h2>
              <p className="text-gray-300 mb-2">
                You can control and manage cookies in various ways. Most web browsers allow you to manage 
                your cookie preferences. You can:
              </p>
              <ul className="list-disc pl-6 text-gray-300 space-y-1">
                <li>Delete cookies from your device</li>
                <li>Block cookies by activating the setting on your browser that allows you to refuse all or some cookies</li>
                <li>Set your browser to notify you when you receive a cookie</li>
              </ul>
              <p className="text-gray-300 mt-2">
                Please note that if you choose to block certain cookies, you may not be able to use all the features of our website.
              </p>
            </section>
            
            <section>
              <h2 className="text-xl text-blue-400 font-semibold mb-3">Changes to Our Cookie Policy</h2>
              <p className="text-gray-300">
                We may update our Cookie Policy from time to time. Any changes will be posted on this page 
                with an updated effective date. We encourage you to review this policy periodically to stay 
                informed about how we are using cookies.
              </p>
            </section>
            
            <section>
              <h2 className="text-xl text-blue-400 font-semibold mb-3">Contact Us</h2>
              <p className="text-gray-300">
                If you have any questions about our Cookie Policy, please contact our support team at 
                support@beanx.com or through our contact form.
              </p>
            </section>
          </div>
          
          <div className="mt-10 py-4 border-t border-gray-800 text-center">
            <p className="text-sm text-gray-400">
              Last updated: April 1, 2025
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}