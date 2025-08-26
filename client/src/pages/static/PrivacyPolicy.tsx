import React from 'react';

export default function PrivacyPolicy() {
  return (
    <div className="container mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold text-white mb-8">Privacy Policy</h1>
        <div className="bg-gray-800 border border-gray-700 rounded-lg p-8">
          <div className="prose prose-invert max-w-none text-gray-300 space-y-6">
            <p className="text-sm italic">Last updated: April 13, 2025</p>
            
            <h2 className="text-xl font-semibold text-white">Introduction</h2>
            <p>
              At BeanX, we take your privacy seriously. This Privacy Policy describes how we collect, use, process, and disclose your information, including personal information, in conjunction with your access to and use of the BeanX platform.
            </p>
            
            <h2 className="text-xl font-semibold text-white mt-8">Information We Collect</h2>
            <p className="mb-4">
              We collect various types of information when you use our platform, including:
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Account information (name, email, username, password)</li>
              <li>Profile information (profile picture, bio, links to your social media)</li>
              <li>Content information (videos uploaded, metadata, thumbnails)</li>
              <li>Usage information (features accessed, time spent on platform)</li>
              <li>Communication information (messages, support requests)</li>
              <li>Payment information (banking details, transaction history)</li>
              <li>Technical information (IP address, device information, cookies)</li>
            </ul>
            
            <h2 className="text-xl font-semibold text-white mt-8">How We Use Your Information</h2>
            <p className="mb-4">
              We use the information we collect for various purposes, including:
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Providing and improving our services</li>
              <li>Processing payments and earnings</li>
              <li>Connecting you with brand partners and monetization opportunities</li>
              <li>Analyzing platform usage and optimizing user experience</li>
              <li>Communicating with you about your account and updates</li>
              <li>Ensuring compliance with our terms and policies</li>
              <li>Preventing fraud and enhancing security</li>
            </ul>
            
            <h2 className="text-xl font-semibold text-white mt-8">Sharing Your Information</h2>
            <p>
              We may share your information with third parties in certain circumstances, including:
            </p>
            <ul className="list-disc pl-6 space-y-2 mt-4">
              <li>With brand partners for monetization opportunities (with your consent)</li>
              <li>With service providers who help us operate our platform</li>
              <li>With payment processors to facilitate transactions</li>
              <li>In response to legal requirements or to protect rights</li>
              <li>In connection with a merger, sale, or acquisition</li>
            </ul>
            
            <h2 className="text-xl font-semibold text-white mt-8" id="cookies">Cookie Policy</h2>
            <p>
              BeanX uses cookies and similar technologies to enhance your experience on our platform. Cookies are small text files stored on your device that help us recognize you, remember your preferences, and understand how you use our site.
            </p>
            <p className="mt-4 mb-4">
              We use the following types of cookies:
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong className="text-white">Essential cookies:</strong> These are necessary for the website to function and cannot be switched off. They are usually set in response to actions you take, such as logging in or filling in forms.</li>
              <li><strong className="text-white">Functional cookies:</strong> These enable enhanced functionality and personalization. They may be set by us or by third-party providers whose services we use on our pages.</li>
              <li><strong className="text-white">Analytical cookies:</strong> These help us understand how visitors interact with our website by collecting and reporting information anonymously.</li>
              <li><strong className="text-white">Marketing cookies:</strong> These track your activity across websites to deliver personalized advertisements.</li>
            </ul>
            <p className="mt-4">
              You can manage cookie preferences through your browser settings. Most browsers allow you to block or delete cookies. However, if you block essential cookies, some parts of our site may not function properly.
            </p>
            
            <h2 className="text-xl font-semibold text-white mt-8">Your Rights and Choices</h2>
            <p className="mb-4">
              Depending on your location, you may have certain rights regarding your personal information, including:
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Accessing, correcting, or deleting your personal information</li>
              <li>Withdrawing consent for certain processing activities</li>
              <li>Requesting a copy of your personal information</li>
              <li>Opting out of certain communications</li>
              <li>Setting preferences for cookies and tracking technologies</li>
            </ul>
            
            <h2 className="text-xl font-semibold text-white mt-8">Security</h2>
            <p>
              We implement appropriate technical and organizational measures to protect your personal information against unauthorized or unlawful processing, accidental loss, destruction, or damage. However, no method of transmission over the Internet or electronic storage is 100% secure, and we cannot guarantee absolute security.
            </p>
            
            <h2 className="text-xl font-semibold text-white mt-8">International Transfers</h2>
            <p>
              Your information may be transferred to and processed in countries other than the country in which you reside. These countries may have data protection laws that are different from the laws of your country. We ensure appropriate safeguards are in place to protect your information when transferred internationally.
            </p>
            
            <h2 className="text-xl font-semibold text-white mt-8">Changes to This Privacy Policy</h2>
            <p>
              We may update this Privacy Policy from time to time. If we make significant changes, we will notify you through the platform or by other means, such as email. Your continued use of the platform after any changes indicates your acceptance of the updated Privacy Policy.
            </p>
            
            <h2 className="text-xl font-semibold text-white mt-8">Contact Us</h2>
            <p>
              If you have any questions or concerns about this Privacy Policy or our data practices, please contact us at privacy@beanx.com.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}