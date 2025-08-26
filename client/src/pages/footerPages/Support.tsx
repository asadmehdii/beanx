import FooterPageLayout from "@/components/FooterPageLayout";

export default function Support() {
  return (
    <FooterPageLayout title="Support">
      <div className="p-8 text-white max-w-2xl mx-auto">
        <p className="mb-4">Need help? Reach out to our support team:</p>
        <p className="font-semibold">📧 Email: <a href="mailto:support@beanx.com" className="text-blue-400">support@beanx.com</a></p>
        <p className="mt-6">We'll get back to you within 24–48 hours.</p>
      </div>
    </FooterPageLayout>
  );
}
