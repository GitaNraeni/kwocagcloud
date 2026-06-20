"use client";

import { useEffect, useState, useCallback } from "react";
import { motion } from "framer-motion";
import {
  Copy,
  Check,
  ExternalLink,
  Eye,
  Download,
  Clock,
  AlertTriangle,
  Cloud,
  Link as LinkIcon,
  Maximize2,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { formatFileSize, getFileCategory } from "@/lib/utils";

interface StatsInfo {
  slug: string;
  originalName: string;
  mimeType: string;
  size: number;
  isPermanent: boolean;
  expiresAt: string | null;
  isExpired: boolean;
  views: number;
  downloads: number;
  createdAt: string;
  url: string;
  fullPreviewUrl: string;
}

// Auto-refresh interval so the uploader sees view/download counts update
// without manually reloading the page.
const REFRESH_INTERVAL_MS = 15000;

export function StatsViewer({ token }: { token: string }) {
  const [data, setData] = useState<StatsInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const fetchStats = useCallback(
    async (showLoading = false) => {
      if (showLoading) setLoading(true);
      try {
        const res = await fetch(`/api/file/stats/${token}`, { cache: "no-store" });
        if (!res.ok) {
          const body = await res.json();
          throw new Error(body.error || "Link statistik tidak ditemukan.");
        }
        const json = await res.json();
        setData(json);
        setError(null);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    fetchStats(true);
    const interval = setInterval(() => fetchStats(false), REFRESH_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [fetchStats]);

  const copyLink = async () => {
    if (!data) return;
    await navigator.clipboard.writeText(data.url);
    setCopied(true);
    toast({ title: "Link berhasil disalin!", variant: "success" });
    setTimeout(() => setCopied(false), 2000);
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

  if (error || !data) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass rounded-2xl p-8 text-center"
      >
        <div className="w-16 h-16 mx-auto rounded-2xl bg-destructive/10 flex items-center justify-center mb-4">
          <AlertTriangle className="w-8 h-8 text-destructive" />
        </div>
        <h2 className="text-xl font-bold text-white mb-2">Link Statistik Tidak Tersedia</h2>
        <p className="text-muted-foreground">{error}</p>
      </motion.div>
    );
  }

  const category = getFileCategory(data.mimeType);
  const previewUrl = `/api/file/${data.slug}`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass rounded-2xl p-6 space-y-5 glow-border"
    >
      {/* Preview */}
      <div className="rounded-xl overflow-hidden bg-black/30">
        {category === "image" && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={previewUrl}
            alt={data.originalName}
            className="w-full max-h-64 object-cover rounded-xl"
          />
        )}
        {category === "video" && (
          <video src={previewUrl} className="w-full max-h-64 rounded-xl" controls />
        )}
      </div>

      {/* File info */}
      <div className="space-y-3">
        <div>
          <p className="text-white font-medium truncate">{data.originalName}</p>
          <p className="text-muted-foreground text-sm">{formatFileSize(data.size)}</p>
        </div>

        <div className="grid grid-cols-3 gap-3 text-sm">
          <div className="bg-muted/50 rounded-xl p-3 text-center">
            <Clock className="w-4 h-4 mx-auto text-muted-foreground mb-1" />
            <p className="text-white font-medium text-xs">
              {data.isPermanent
                ? "Permanent"
                : data.isExpired
                ? "Expired"
                : new Date(data.expiresAt!).toLocaleDateString("id-ID")}
            </p>
            <p className="text-muted-foreground text-[10px]">Aktif Sampai</p>
          </div>
          <div className="bg-muted/50 rounded-xl p-3 text-center">
            <Eye className="w-4 h-4 mx-auto text-muted-foreground mb-1" />
            <p className="text-white font-medium text-xs">{data.views}</p>
            <p className="text-muted-foreground text-[10px]">Views</p>
          </div>
          <div className="bg-muted/50 rounded-xl p-3 text-center">
            <Download className="w-4 h-4 mx-auto text-muted-foreground mb-1" />
            <p className="text-white font-medium text-xs">{data.downloads}</p>
            <p className="text-muted-foreground text-[10px]">Downloads</p>
          </div>
        </div>
      </div>

      {/* Link */}
      <div className="bg-muted/50 rounded-xl p-3">
        <div className="flex items-center gap-2">
          <LinkIcon className="w-4 h-4 text-muted-foreground shrink-0" />
          <code className="flex-1 text-primary text-sm truncate">{data.url}</code>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-3">
        <Button onClick={copyLink} className="flex-1" variant={copied ? "secondary" : "default"}>
          {copied ? (
            <>
              <Check className="w-4 h-4 mr-2" />
              Tersalin!
            </>
          ) : (
            <>
              <Copy className="w-4 h-4 mr-2" />
              Copy Link
            </>
          )}
        </Button>
        <Button
          variant="outline"
          className="flex-1"
          onClick={() => window.open(data.url, "_blank")}
        >
          <ExternalLink className="w-4 h-4 mr-2" />
          Lihat
        </Button>
        <Button
          variant="outline"
          size="icon"
          title="Lihat Full Preview"
          onClick={() => window.open(data.fullPreviewUrl, "_blank")}
        >
          <Maximize2 className="w-4 h-4" />
        </Button>
      </div>

      <p className="text-center text-[11px] text-muted-foreground flex items-center justify-center gap-1">
        <RefreshCw className="w-3 h-3" />
        Statistik diperbarui otomatis. Simpan link ini untuk memantau file kamu.
      </p>
    </motion.div>
  );
}
