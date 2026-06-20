import { StatsViewer } from "@/components/stats-viewer";
import { Cloud } from "lucide-react";
import Link from "next/link";

export default function StatsPage({ params }: { params: { token: string } }) {
  return (
    <main className="min-h-screen bg-background">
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

      <div className="container mx-auto px-4 py-6 max-w-2xl">
        <div className="text-center mb-6">
          <h1 className="text-xl font-bold text-white">Statistik File</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Halaman pribadi kamu untuk memantau file ini. Jangan bagikan link ini ke orang lain.
          </p>
        </div>
        <StatsViewer token={params.token} />
      </div>
    </main>
  );
}
