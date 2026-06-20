"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Download,
  Copy,
  Check,
  AlertTriangle,
  Cloud,
  Maximize2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { getFileCategory } from "@/lib/utils";

interface FileInfo {
  slug: string;
  originalName: string;
  mimeType: string;
  extension: string;
  size: number;
  isPermanent: boolean;
  expiresAt: string | null;
  views: number;
  downloads: number;
  createdAt: string;
}

export function FileViewer({ slug }: { slug: string }) {
  const [file, setFile] = useState<FileInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchFileInfo();
  }, [slug]);

  const fetchFileInfo = async () => {
    try {
      const res = await fetch(`/api/file/${slug}/info`);
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "File tidak ditemukan.");
      }
      const data = await res.json();
      setFile(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const copyLink = async () => {
    const url = `${window.location.origin}/f/${slug}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    toast({ title: "Link berhasil disalin!", variant: "success" });
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const link = document.createElement("a");
    link.href = `/api/file/${slug}/download`;
    link.download = file?.originalName || "file";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-12 h-12 rounded-xl gradient-primary flex items-center justify-center animate-pulse">
          <Cloud className="w-6 h-6 text-primary-foreground" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass rounded-2xl p-8 text-center"
      >
        <div className="w-16 h-16 mx-auto rounded-2xl bg-destructive/10 flex items-center justify-center mb-4">
          <AlertTriangle className="w-8 h-8 text-destructive" />
        </div>
        <h2 className="text-xl font-bold text-white mb-2">File Tidak Tersedia</h2>
        <p className="text-muted-foreground">
          File sudah kadaluarsa atau telah dihapus.
        </p>
      </motion.div>
    );
  }

  if (!file) return null;

  const category = getFileCategory(file.mimeType);
  const fileUrl = `/api/file/${slug}`;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-4"
    >
      {/* Media Display - Clean, just the content */}
      <div className="rounded-2xl overflow-hidden bg-black/30">
        {category === "image" && (
          <img
            src={fileUrl}
            alt={file.originalName}
            className="w-full max-h-[80vh] object-contain mx-auto"
          />
        )}
        {category === "video" && (
          <video
            src={fileUrl}
            controls
            autoPlay
            className="w-full max-h-[80vh] mx-auto"
          />
        )}
      </div>

      {/* Minimal action bar */}
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground truncate">
          {file.originalName}
        </p>
        <div className="flex gap-2 shrink-0">
          <Button
            onClick={() => window.open(`/f/${slug}/p`, "_blank")}
            variant="outline"
            size="sm"
            className="rounded-xl"
            title="Lihat Full Preview"
          >
            <Maximize2 className="w-4 h-4" />
          </Button>
          <Button
            onClick={handleDownload}
            size="sm"
            className="rounded-xl"
          >
            <Download className="w-4 h-4 mr-1.5" />
            Download
          </Button>
          <Button
            onClick={copyLink}
            variant={copied ? "secondary" : "outline"}
            size="sm"
            className="rounded-xl"
          >
            {copied ? (
              <Check className="w-4 h-4" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
          </Button>
        </div>
      </div>
    </motion.div>
  );
}
