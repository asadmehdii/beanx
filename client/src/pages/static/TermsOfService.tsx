import React from 'react';

export default function TermsOfService() {
  return (
    <div className="container mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold text-white mb-8">Terms of Service</h1>
        <div className="bg-gray-800 border border-gray-700 rounded-lg p-8">
          <div className="prose prose-invert max-w-none text-gray-300 space-y-6">
            <p className="text-sm italic text-gray-400">Last updated: April 13, 2025</p>
            
            <h2 className="text-xl font-semibold text-white">1. Introduction</h2>
            <p className="text-gray-300">
              Welcome to BeanX ("we," "our," or "us"). By accessing or using our platform, you agree to be bound by these Terms of Service ("Terms"). Please read these Terms carefully before using our services.
            </p>
            
            <h2 className="text-xl font-semibold text-white mt-8">2. Eligibility</h2>
            <p className="text-gray-300">
              To use BeanX, you must be at least 18 years old and capable of forming a binding contract. By using our platform, you represent and warrant that you meet these requirements. If you are using BeanX on behalf of a company or organization, you represent and warrant that you have the authority to bind that entity to these Terms.
            </p>
            
            <h2 className="text-xl font-semibold text-white mt-8" id="guidelines">3. Account Registration</h2>
            <p className="text-gray-300">
              To access certain features of our platform, you must create an account. You agree to provide accurate, current, and complete information during the registration process and to update such information to keep it accurate, current, and complete. You are responsible for safeguarding your password and for all activities that occur under your account.
            </p>
            
            <h2 className="text-xl font-semibold text-white mt-8">4. User Content</h2>
            <p className="text-gray-300">
              You retain ownership of any content you upload to BeanX ("User Content"). However, by uploading User Content, you grant us a non-exclusive, worldwide, royalty-free license to use, reproduce, modify, adapt, publish, translate, create derivative works from, distribute, and display such content in connection with providing and promoting our services.
            </p>
            <p className="mt-4 text-gray-300">
              You represent and warrant that you own or have the necessary rights to your User Content and that it does not violate any third party's rights or any applicable laws.
            </p>
            
            <h2 className="text-xl font-semibold text-white mt-8">5. Prohibited Conduct</h2>
            <p className="mb-4 text-gray-300">
              You agree not to:
            </p>
            <ul className="list-disc pl-6 space-y-2 text-gray-300">
              <li>Violate any applicable laws or regulations</li>
              <li>Infringe on the rights of others, including intellectual property rights</li>
              <li>Upload content that is illegal, harmful, threatening, abusive, defamatory, obscene, or otherwise objectionable</li>
              <li>Impersonate any person or entity or falsely state or misrepresent your affiliation</li>
              <li>Use our platform for any illegal or unauthorized purpose</li>
              <li>Attempt to gain unauthorized access to our systems or user accounts</li>
              <li>Interfere with or disrupt the integrity or performance of our platform</li>
              <li>Collect or store personal data about other users without their consent</li>
            </ul>
            
            <h2 className="text-xl font-semibold text-white mt-8">6. Monetization and Payments</h2>
            <p className="text-gray-300">
              BeanX facilitates monetization opportunities for content creators. We may charge fees for certain services or take a percentage of earnings generated through our platform. Payment terms, including payout schedules and minimum thresholds, are subject to our Payment Terms, which are incorporated into these Terms by reference.
            </p>
            
            <h2 className="text-xl font-semibold text-white mt-8">7. Termination</h2>
            <p className="text-gray-300">
              We reserve the right to suspend or terminate your account and access to our platform at any time for any reason, including if we believe you have violated these Terms. Upon termination, your license to use our platform will immediately cease.
            </p>
            
            <h2 className="text-xl font-semibold text-white mt-8">8. Disclaimer of Warranties</h2>
            <p className="text-gray-300">
              OUR PLATFORM IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT WARRANTIES OF ANY KIND, EITHER EXPRESS OR IMPLIED. TO THE FULLEST EXTENT PERMISSIBLE UNDER APPLICABLE LAW, WE DISCLAIM ALL WARRANTIES, EXPRESS OR IMPLIED, INCLUDING IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT.
            </p>
            
            <h2 className="text-xl font-semibold text-white mt-8">9. Limitation of Liability</h2>
            <p className="text-gray-300">
              TO THE MAXIMUM EXTENT PERMITTED BY LAW, IN NO EVENT SHALL BEANX BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, OR ANY LOSS OF PROFITS OR REVENUES, WHETHER INCURRED DIRECTLY OR INDIRECTLY, OR ANY LOSS OF DATA, USE, GOODWILL, OR OTHER INTANGIBLE LOSSES, RESULTING FROM YOUR ACCESS TO OR USE OF OR INABILITY TO ACCESS OR USE THE PLATFORM.
            </p>
            
            <h2 className="text-xl font-semibold text-white mt-8">10. Changes to Terms</h2>
            <p className="text-gray-300">
              We may update these Terms from time to time. If we make significant changes, we will notify you through the platform or by other means, such as email. Your continued use of the platform after any changes indicates your acceptance of the updated Terms.
            </p>
            
            <h2 className="text-xl font-semibold text-white mt-8">11. Governing Law</h2>
            <p className="text-gray-300">
              These Terms shall be governed by and construed in accordance with the laws of the State of California, without regard to its conflict of law provisions. Any disputes arising under these Terms shall be resolved exclusively in the state or federal courts located in San Francisco County, California.
            </p>
            
            <h2 className="text-xl font-semibold text-white mt-8">12. Contact Information</h2>
            <p className="text-gray-300">
              If you have any questions about these Terms, please contact us at legal@beanx.com.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}