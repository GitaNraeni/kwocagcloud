import { UploadSection } from "@/components/upload-section";
import { Header } from "@/components/header";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-background">
      <Header />
      <div className="container mx-auto px-4 py-12 max-w-3xl">
        {/* Hero */}
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-bold mb-4">
            Upload foto & video,{" "}
            <span className="text-gradient">dapatkan link instan.</span>
          </h1>
          <p className="text-muted-foreground text-lg">
            Share gambar dan video dengan link langsung. Cepat, simpel, tanpa ribet.
          </p>
        </div>

        {/* Upload Section */}
        <UploadSection />
      </div>
    </main>
  );
}
