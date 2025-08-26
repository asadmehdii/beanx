import FooterPageLayout from "@/components/FooterPageLayout";

export default function HowItWorks() {
  return (
    <FooterPageLayout title="How BeanX Works">
      <div className="p-8 text-white max-w-3xl mx-auto">
        <p className="mb-4">
          BeanX allows creators to monetize short-form videos on platforms like TikTok, YouTube Shorts, and Instagram Reels.
        </p>
        <ol className="list-decimal list-inside space-y-2">
          <li>Create an account and connect your social platforms.</li>
          <li>Upload a video that matches a brand campaign.</li>
          <li>Earn money based on your views and engagement.</li>
          <li>Cash out your earnings securely.</li>
        </ol>
      </div>
    </FooterPageLayout>
  );
}