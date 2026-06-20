import { FileViewer } from "@/components/file-viewer";
import { Cloud } from "lucide-react";
import Link from "next/link";

export default function FilePage({ params }: { params: { slug: string } }) {
  return (
    <main className="min-h-screen bg-background">
      {/* Minimal header - just branding */}
      <header className="border-b border-border/30 bg-background/80 backdrop-blur-xl">
        <div className="container mx-auto px-4 h-12 flex items-center">
          <Link href="/" className="flex items-center gap-2 opacity-60 hover:opacity-100 transition-opacity">
            <div className="w-6 h-6 rounded-md gradient-primary flex items-center justify-center">
              <Cloud className="w-3.5 h-3.5 text-primary-foreground" />
            </div>
            <span className="font-semibold text-sm text-white">KWOCAG Cloud</span>
          </Link>
        </div>
      </header>

      <div className="container mx-auto px-4 py-6 max-w-4xl">
        <FileViewer slug={params.slug} />
      </div>
    </main>
  );
}
