"use client";

import { useState, useCallback, useEffect, useMemo } from "react";
import { useDropzone } from "react-dropzone";
import { motion, AnimatePresence } from "framer-motion";
import {
  Upload,
  Image,
  Video,
  X,
  Copy,
  ExternalLink,
  Check,
  Loader2,
  Eye,
  Download,
  Clock,
  Link as LinkIcon,
  BarChart3,
  Maximize2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { formatFileSize, getFileCategory } from "@/lib/utils";

const expirationOptions = [
  { label: "30 Hari", value: "30d" },
  { label: "90 Hari", value: "90d" },
  { label: "1 Tahun", value: "1y" },
  { label: "Permanent", value: "permanent" },
];

interface PublicSettings {
  siteName: string;
  allowedExtensions: string;
  maxFileSizeMB: number;
  maxUploadPerIpPerDay: number;
}

interface UploadResult {
  slug: string;
  statsToken: string;
  originalName: string;
  size: number;
  mimeType: string;
  expiresAt: string | null;
  isPermanent: boolean;
  url: string;
  statsUrl: string;
  fileUrl: string;
}

export function UploadSection() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [expiration, setExpiration] = useState("30d");
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<UploadResult | null>(null);
  const [copiedMedia, setCopiedMedia] = useState(false);
  const [copiedStats, setCopiedStats] = useState(false);
  const [settings, setSettings] = useState<PublicSettings | null>(null);
  const { toast } = useToast();

  // Pull live settings from the dashboard (max size, allowed extensions)
  // so the homepage always reflects whatever the admin configured, without
  // needing a redeploy.
  useEffect(() => {
    fetch("/api/settings/public", { cache: "no-store" })
      .then((res) => res.json())
      .then(setSettings)
      .catch(() => {
        setSettings({
          siteName: "KWOCAG Cloud",
          allowedExtensions: "jpg,jpeg,png,gif,webp,mp4,webm,mov",
          maxFileSizeMB: 100,
          maxUploadPerIpPerDay: 20,
        });
      });
  }, []);

  const acceptedTypes = useMemo(() => {
    const exts = (settings?.allowedExtensions || "jpg,jpeg,png,gif,webp,mp4,webm,mov")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);

    const imageExts = exts.filter((e) =>
      ["jpg", "jpeg", "png", "gif", "webp", "bmp", "svg"].includes(e)
    );
    const videoExts = exts.filter((e) =>
      ["mp4", "webm", "mov", "avi", "mkv"].includes(e)
    );

    const map: Record<string, string[]> = {};
    if (imageExts.length) map["image/*"] = imageExts.map((e) => `.${e}`);
    if (videoExts.length) map["video/*"] = videoExts.map((e) => `.${e}`);
    return map;
  }, [settings]);

  const maxSizeBytes = (settings?.maxFileSizeMB || 100) * 1024 * 1024;

  const onDrop = useCallback((acceptedFiles: File[], rejectedFiles: any[]) => {
    if (rejectedFiles.length > 0) {
      const reason = rejectedFiles[0]?.errors?.[0]?.code;
      toast({
        title: "File tidak didukung",
        description:
          reason === "file-too-large"
            ? `Ukuran file melebihi batas maksimal ${settings?.maxFileSizeMB || 100}MB.`
            : "Hanya file gambar dan video yang diizinkan.",
        variant: "destructive",
      });
      return;
    }

    const selectedFile = acceptedFiles[0];
    if (!selectedFile) return;

    const category = getFileCategory(selectedFile.type);
    if (category !== "image" && category !== "video") {
      toast({
        title: "File tidak didukung",
        description: "Hanya file gambar dan video yang diizinkan.",
        variant: "destructive",
      });
      return;
    }

    setFile(selectedFile);
    setResult(null);

    const url = URL.createObjectURL(selectedFile);
    setPreview(url);
  }, [toast, settings]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: false,
    maxSize: maxSizeBytes,
    accept: acceptedTypes,
  });

  const removeFile = () => {
    if (preview) URL.revokeObjectURL(preview);
    setFile(null);
    setPreview(null);
    setResult(null);
  };

  const handleUpload = async () => {
    if (!file) return;

    setUploading(true);
    setProgress(0);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("expiration", expiration);

      const progressInterval = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return 90;
          }
          return prev + 10;
        });
      }, 200);

      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      clearInterval(progressInterval);
      setProgress(100);

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Upload gagal");
      }

      setResult(data);
      toast({
        title: "Upload berhasil!",
        description: "Link akses media & link statistik sudah siap dibagikan.",
        variant: "success",
      });
    } catch (error: any) {
      toast({
        title: "Upload gagal",
        description: error.message || "Terjadi kesalahan saat upload.",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  const copyMediaLink = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(result.url);
    setCopiedMedia(true);
    toast({ title: "Link akses media berhasil disalin!", variant: "success" });
    setTimeout(() => setCopiedMedia(false), 2000);
  };

  const copyStatsLink = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(result.statsUrl);
    setCopiedStats(true);
    toast({ title: "Link statistik berhasil disalin!", variant: "success" });
    setTimeout(() => setCopiedStats(false), 2000);
  };

  return (
    <div className="space-y-6">
      <AnimatePresence mode="wait">
        {!result ? (
          <motion.div
            key="upload"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-6"
          >
            {/* Dropzone */}
            <div
              {...getRootProps()}
              className={`
                relative border-2 border-dashed rounded-2xl p-8 md:p-12 text-center cursor-pointer
                transition-all duration-300
                ${isDragActive
                  ? "border-primary bg-primary/5 scale-[1.02]"
                  : "border-border hover:border-primary/50 hover:bg-card/50"
                }
                ${file ? "border-primary/30 bg-card/30" : ""}
              `}
            >
              <input {...getInputProps()} />

              {!file ? (
                <div className="space-y-4">
                  <div className="w-16 h-16 mx-auto rounded-2xl gradient-primary flex items-center justify-center opacity-80">
                    <Upload className="w-8 h-8 text-primary-foreground" />
                  </div>
                  <div>
                    <p className="text-white font-medium text-lg">
                      {isDragActive
                        ? "Lepaskan file di sini..."
                        : "Drag & drop file di sini"}
                    </p>
                    <p className="text-muted-foreground mt-1">
                      atau klik untuk memilih file
                    </p>
                    <div className="flex items-center justify-center gap-4 mt-3">
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground bg-muted px-2 py-1 rounded-lg">
                        <Image className="w-3 h-3" /> Gambar
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground bg-muted px-2 py-1 rounded-lg">
                        <Video className="w-3 h-3" /> Video
                      </span>
                      <span className="text-xs text-muted-foreground">
                        Maks {settings?.maxFileSizeMB ?? 100}MB
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Preview */}
                  {preview && getFileCategory(file.type) === "image" && (
                    <div className="relative w-full max-w-xs mx-auto rounded-xl overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={preview}
                        alt="Preview"
                        className="w-full h-48 object-cover rounded-xl"
                      />
                    </div>
                  )}
                  {preview && getFileCategory(file.type) === "video" && (
                    <div className="relative w-full max-w-xs mx-auto rounded-xl overflow-hidden">
                      <video
                        src={preview}
                        className="w-full h-48 object-cover rounded-xl"
                        controls
                      />
                    </div>
                  )}

                  {/* File info */}
                  <div className="flex items-center justify-center gap-3">
                    <div className="text-primary">
                      {getFileCategory(file.type) === "image" ? (
                        <Image className="w-6 h-6" />
                      ) : (
                        <Video className="w-6 h-6" />
                      )}
                    </div>
                    <div className="text-left">
                      <p className="text-white font-medium truncate max-w-[200px] md:max-w-[300px]">
                        {file.name}
                      </p>
                      <p className="text-muted-foreground text-sm">
                        {formatFileSize(file.size)}
                      </p>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        removeFile();
                      }}
                      className="p-1 rounded-lg hover:bg-muted transition-colors"
                    >
                      <X className="w-4 h-4 text-muted-foreground" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Options */}
            {file && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-4"
              >
                {/* Expiration select */}
                <div className="glass rounded-2xl p-4">
                  <label className="text-sm text-muted-foreground mb-2 block">
                    Masa Aktif File
                  </label>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {expirationOptions.map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => setExpiration(opt.value)}
                        className={`
                          px-4 py-2 rounded-xl text-sm font-medium transition-all
                          ${expiration === opt.value
                            ? "gradient-primary text-primary-foreground shadow-lg shadow-primary/20"
                            : "bg-muted text-muted-foreground hover:text-white hover:bg-muted/80"
                          }
                        `}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Upload progress */}
                {uploading && (
                  <div className="space-y-2">
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <motion.div
                        className="h-full gradient-primary rounded-full"
                        initial={{ width: 0 }}
                        animate={{ width: `${progress}%` }}
                        transition={{ duration: 0.3 }}
                      />
                    </div>
                    <p className="text-sm text-muted-foreground text-center">
                      Mengupload... {progress}%
                    </p>
                  </div>
                )}

                {/* Upload button */}
                <Button
                  size="lg"
                  className="w-full"
                  onClick={handleUpload}
                  disabled={uploading}
                >
                  {uploading ? (
                    <>
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                      Mengupload...
                    </>
                  ) : (
                    <>
                      <Upload className="w-5 h-5 mr-2" />
                      Upload Sekarang
                    </>
                  )}
                </Button>
              </motion.div>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="result"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass rounded-2xl p-6 space-y-5 glow-border"
          >
            {/* Preview */}
            {preview && getFileCategory(result.mimeType) === "image" && (
              <div className="rounded-xl overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={preview}
                  alt="Preview"
                  className="w-full max-h-64 object-cover rounded-xl"
                />
              </div>
            )}
            {preview && getFileCategory(result.mimeType) === "video" && (
              <div className="rounded-xl overflow-hidden">
                <video
                  src={preview}
                  className="w-full max-h-64 rounded-xl"
                  controls
                />
              </div>
            )}

            {/* File info + stats for uploader */}
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="text-primary">
                  {getFileCategory(result.mimeType) === "image" ? (
                    <Image className="w-5 h-5" />
                  ) : (
                    <Video className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <p className="text-white font-medium">{result.originalName}</p>
                  <p className="text-muted-foreground text-sm">
                    {formatFileSize(result.size)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-sm">
                <div className="bg-muted/50 rounded-xl p-3 text-center">
                  <Clock className="w-4 h-4 mx-auto text-muted-foreground mb-1" />
                  <p className="text-white font-medium text-xs">
                    {result.isPermanent
                      ? "Permanent"
                      : new Date(result.expiresAt!).toLocaleDateString("id-ID")}
                  </p>
                  <p className="text-muted-foreground text-[10px]">Aktif Sampai</p>
                </div>
                <div className="bg-muted/50 rounded-xl p-3 text-center">
                  <Eye className="w-4 h-4 mx-auto text-muted-foreground mb-1" />
                  <p className="text-white font-medium text-xs">0</p>
                  <p className="text-muted-foreground text-[10px]">Views</p>
                </div>
                <div className="bg-muted/50 rounded-xl p-3 text-center">
                  <Download className="w-4 h-4 mx-auto text-muted-foreground mb-1" />
                  <p className="text-white font-medium text-xs">0</p>
                  <p className="text-muted-foreground text-[10px]">Downloads</p>
                </div>
              </div>
            </div>

            {/* Link 1: Media access link */}
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
                1. Link Akses Media
              </p>
              <div className="bg-muted/50 rounded-xl p-3">
                <div className="flex items-center gap-2">
                  <LinkIcon className="w-4 h-4 text-muted-foreground shrink-0" />
                  <code className="flex-1 text-primary text-sm truncate">
                    {result.url}
                  </code>
                </div>
              </div>
              <div className="flex gap-3">
                <Button onClick={copyMediaLink} className="flex-1" variant={copiedMedia ? "secondary" : "default"}>
                  {copiedMedia ? (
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
                  onClick={() => window.open(result.url, "_blank")}
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  Lihat
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  title="Lihat Full Preview"
                  onClick={() => window.open(`/f/${result.slug}/p`, "_blank")}
                >
                  <Maximize2 className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Link 2: Stats link */}
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
                2. Link Statistik (privat, jangan dibagikan)
              </p>
              <div className="bg-muted/50 rounded-xl p-3">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-muted-foreground shrink-0" />
                  <code className="flex-1 text-primary text-sm truncate">
                    {result.statsUrl}
                  </code>
                </div>
              </div>
              <div className="flex gap-3">
                <Button onClick={copyStatsLink} variant={copiedStats ? "secondary" : "outline"} className="flex-1">
                  {copiedStats ? (
                    <>
                      <Check className="w-4 h-4 mr-2" />
                      Tersalin!
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 mr-2" />
                      Copy Link Statistik
                    </>
                  )}
                </Button>
                <Button
                  variant="ghost"
                  className="flex-1"
                  onClick={() => window.open(result.statsUrl, "_blank")}
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  Buka Statistik
                </Button>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Gunakan link ini kapan saja untuk memantau jumlah views & downloads file kamu.
              </p>
            </div>

            {/* Upload another */}
            <Button
              variant="ghost"
              className="w-full text-muted-foreground"
              onClick={removeFile}
            >
              Upload file lain
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
