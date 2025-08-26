import React from 'react';
import FooterPageLayout from '@/components/FooterPageLayout';
import { Mail } from 'lucide-react';

export default function AccountDeletion() {
  return (
    <FooterPageLayout title="Account Deletion">
      <div className="max-w-3xl mx-auto">
        <div className="bg-gray-800 bg-opacity-50 p-6 rounded-lg border border-gray-700 mb-8">
          <h2 className="text-2xl font-semibold text-white mb-4">Account Deletion Request</h2>
          
          <div className="flex items-center space-x-3 mb-6 bg-blue-900 bg-opacity-30 p-4 rounded-lg border border-blue-800">
            <Mail className="h-6 w-6 text-blue-400" />
            <p className="text-blue-200">
              To request account deletion, please contact support at <a href="mailto:support@beanx.com" className="text-blue-400 hover:underline font-medium">support@beanx.com</a>
            </p>
          </div>
          
          <h3 className="text-xl font-medium text-white mt-8 mb-3">What happens when your account is deleted?</h3>
          <ul className="list-disc pl-6 space-y-2 text-gray-300">
            <li>All your personal information will be permanently removed from our systems</li>
            <li>Your uploaded videos will be deleted from our servers</li>
            <li>Your account history, earnings, and analytics data will be erased</li>
            <li>Your connections to social media platforms will be revoked</li>
            <li>You will no longer be able to access the platform using your credentials</li>
          </ul>
          
          <div className="mt-8 p-4 bg-gray-900 rounded-lg">
            <h3 className="text-lg font-medium text-white mb-2">Please Note:</h3>
            <p className="text-gray-400">
              Account deletion is permanent and cannot be undone. If you have any pending earnings, 
              please make sure to withdraw them before requesting account deletion.
            </p>
          </div>
          
          <div className="mt-8 border-t border-gray-700 pt-6">
            <h3 className="text-xl font-medium text-white mb-3">Alternative Options</h3>
            <p className="text-gray-300 mb-4">
              If you're experiencing issues with the platform or have concerns about your account, 
              you might consider these alternatives before deletion:
            </p>
            <ul className="list-disc pl-6 space-y-2 text-gray-300">
              <li>Contact our support team to resolve specific issues</li>
              <li>Temporarily deactivate your account instead of permanent deletion</li>
              <li>Update your notification preferences to reduce emails</li>
              <li>Review and adjust your privacy settings</li>
            </ul>
          </div>
        </div>
      </div>
    </FooterPageLayout>
  );
} 