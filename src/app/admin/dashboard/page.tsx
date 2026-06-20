"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  FileIcon,
  HardDrive,
  Eye,
  Download,
  CheckCircle,
  XCircle,
  Search,
  Trash2,
  Copy,
  ExternalLink,
  RefreshCw,
  LogOut,
  Clock,
  Cloud,
  Settings,
  Save,
  Loader2,
  Wifi,
  BarChart3,
  Bell,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { formatFileSize, formatDate, formatRemaining } from "@/lib/utils";

interface Stats {
  totalFiles: number;
  activeFiles: number;
  expiredFiles: number;
  totalViews: number;
  totalDownloads: number;
  totalStorage: number;
}

interface FileItem {
  id: string;
  slug: string;
  statsToken: string;
  originalName: string;
  mimeType: string;
  extension: string;
  size: number;
  uploadIp: string;
  expiresAt: string | null;
  isPermanent: boolean;
  views: number;
  downloads: number;
  createdAt: string;
  isExpired: boolean;
}

interface AppSettings {
  siteName: string;
  telegramBotToken: string;
  telegramChatId: string;
  telegramAlertChatId: string;
  allowedExtensions: string;
  maxFileSizeMB: string;
  maxUploadPerIpPerDay: string;
}

const PAGE_LIMIT = 10;
const REALTIME_INTERVAL_MS = 8000;

export default function AdminDashboard() {
  const [tab, setTab] = useState<"files" | "settings">("files");
  const [stats, setStats] = useState<Stats | null>(null);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [settings, setSettingsState] = useState<AppSettings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [liveTick, setLiveTick] = useState(0);
  const router = useRouter();
  const { toast } = useToast();
  const confirm = useConfirm();
  const isFetchingRef = useRef(false);

  const getToken = () => sessionStorage.getItem("admin_token") || "";

  const handleAuthFailure = useCallback(() => {
    sessionStorage.removeItem("admin_token");
    router.push("/admin");
  }, [router]);

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/stats", {
        headers: { Authorization: `Bearer ${getToken()}` },
        cache: "no-store",
      });
      if (res.status === 401) {
        handleAuthFailure();
        return;
      }
      const data = await res.json();
      setStats(data);
    } catch {
      // keep last known stats on transient network errors
    }
  }, [handleAuthFailure]);

  const fetchFiles = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: PAGE_LIMIT.toString(),
      });
      if (search) params.set("search", search);
      if (typeFilter) params.set("type", typeFilter);
      if (statusFilter) params.set("status", statusFilter);

      const res = await fetch(`/api/admin/files?${params}`, {
        headers: { Authorization: `Bearer ${getToken()}` },
        cache: "no-store",
      });
      if (res.status === 401) {
        handleAuthFailure();
        return;
      }
      const data = await res.json();
      setFiles(data.files);
      setTotalPages(Math.max(1, data.totalPages));
      setTotalItems(data.total);
    } catch {
      // ignore transient errors, keep showing last known list
    } finally {
      isFetchingRef.current = false;
    }
  }, [page, search, typeFilter, statusFilter, handleAuthFailure]);

  const fetchSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/settings", {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (res.ok) {
        const data = await res.json();
        setSettingsState(data);
      }
    } catch {
      // ignore
    }
  }, []);

  // Initial auth check + load
  useEffect(() => {
    const token = sessionStorage.getItem("admin_token");
    if (!token) {
      router.push("/admin");
      return;
    }
    setLoading(false);
    fetchStats();
    fetchFiles();
    fetchSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Refetch file list whenever filters/page change
  useEffect(() => {
    if (!loading) fetchFiles();
  }, [page, search, typeFilter, statusFilter, loading, fetchFiles]);

  // Real-time polling: keep stats + file list fresh automatically while
  // the dashboard tab is open, so IP/views/downloads/status reflect what's
  // actually happening without manual refresh.
  useEffect(() => {
    if (loading) return;
    const interval = setInterval(() => {
      fetchStats();
      fetchFiles();
      setLiveTick((t) => t + 1);
    }, REALTIME_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [loading, fetchStats, fetchFiles]);

  const handleDelete = async (id: string, name: string) => {
    const ok = await confirm({
      title: "Hapus file ini?",
      description: `"${name}" akan dihapus permanen dari server dan tidak bisa dikembalikan.`,
      confirmText: "Ya, Hapus",
      variant: "destructive",
    });
    if (!ok) return;

    try {
      const res = await fetch(`/api/admin/files/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (!res.ok) throw new Error();
      toast({ title: "File berhasil dihapus permanen.", variant: "success" });
      fetchFiles();
      fetchStats();
    } catch {
      toast({ title: "Gagal menghapus file.", variant: "destructive" });
    }
  };

  const handleCleanup = async () => {
    const ok = await confirm({
      title: "Bersihkan semua file expired?",
      description:
        "Semua file yang sudah kadaluarsa akan dihapus permanen dari server (file & data).",
      confirmText: "Ya, Bersihkan",
      variant: "destructive",
    });
    if (!ok) return;

    try {
      const res = await fetch("/api/admin/cleanup", {
        method: "POST",
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const data = await res.json();
      toast({
        title: `${data.deleted} file expired berhasil dihapus permanen.`,
        variant: "success",
      });
      fetchFiles();
      fetchStats();
    } catch {
      toast({ title: "Gagal membersihkan.", variant: "destructive" });
    }
  };

  const handleChangeExpiration = async (id: string, expiration: string) => {
    try {
      const res = await fetch(`/api/admin/files/${id}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${getToken()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ expiration }),
      });
      if (!res.ok) throw new Error();
      toast({ title: "Masa aktif berhasil diubah.", variant: "success" });
      fetchFiles();
    } catch {
      toast({ title: "Gagal mengubah masa aktif.", variant: "destructive" });
    }
  };

  const handleSaveSettings = async () => {
    if (!settings) return;
    setSavingSettings(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${getToken()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        const data = await res.json();
        setSettingsState(data);
        toast({
          title: "Settings berhasil disimpan.",
          description: "Perubahan langsung berlaku di halaman utama.",
          variant: "success",
        });
      } else {
        throw new Error();
      }
    } catch {
      toast({ title: "Gagal menyimpan settings.", variant: "destructive" });
    } finally {
      setSavingSettings(false);
    }
  };

  const copyLink = (slug: string) => {
    navigator.clipboard.writeText(`${window.location.origin}/f/${slug}`);
    toast({ title: "Link media berhasil disalin!", variant: "success" });
  };

  const copyStatsLink = (statsToken: string) => {
    navigator.clipboard.writeText(`${window.location.origin}/s/${statsToken}`);
    toast({ title: "Link statistik berhasil disalin!", variant: "success" });
  };

  const logout = () => {
    sessionStorage.removeItem("admin_token");
    router.push("/admin");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <RefreshCw className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border/50 bg-background/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg gradient-primary flex items-center justify-center">
              <Cloud className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="font-bold text-lg text-white">Admin Dashboard</span>
            <span
              key={liveTick}
              className="hidden md:inline-flex items-center gap-1 text-[11px] text-green-400 bg-green-500/10 px-2 py-1 rounded-lg ml-2"
              title="Data diperbarui otomatis setiap beberapa detik"
            >
              <Wifi className="w-3 h-3" />
              Realtime
            </span>
          </div>
          <div className="flex items-center gap-2">
            {/* Tab switcher */}
            <div className="flex bg-muted rounded-xl p-1 mr-2">
              <button
                onClick={() => setTab("files")}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                  tab === "files"
                    ? "bg-card text-white shadow-sm"
                    : "text-muted-foreground hover:text-white"
                }`}
              >
                <FileIcon className="w-4 h-4 inline mr-1" />
                Files
              </button>
              <button
                onClick={() => setTab("settings")}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                  tab === "settings"
                    ? "bg-card text-white shadow-sm"
                    : "text-muted-foreground hover:text-white"
                }`}
              >
                <Settings className="w-4 h-4 inline mr-1" />
                Settings
              </button>
            </div>
            <Button variant="ghost" size="sm" onClick={logout}>
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8 space-y-8">
        {tab === "files" ? (
          <>
            {/* Stats */}
            {stats && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4"
              >
                {[
                  { label: "Total Files", value: stats.totalFiles, icon: FileIcon },
                  { label: "Storage", value: formatFileSize(stats.totalStorage), icon: HardDrive },
                  { label: "Total Views", value: stats.totalViews, icon: Eye },
                  { label: "Downloads", value: stats.totalDownloads, icon: Download },
                  { label: "Aktif", value: stats.activeFiles, icon: CheckCircle },
                  { label: "Expired", value: stats.expiredFiles, icon: XCircle },
                ].map((stat, i) => (
                  <div key={i} className="glass rounded-2xl p-4">
                    <div className="flex items-center gap-2 text-muted-foreground mb-1">
                      <stat.icon className="w-4 h-4" />
                      <span className="text-xs">{stat.label}</span>
                    </div>
                    <p className="text-xl font-bold text-white">{stat.value}</p>
                  </div>
                ))}
              </motion.div>
            )}

            {/* Filters */}
            <div className="glass rounded-2xl p-4">
              <div className="flex flex-col md:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Cari file..."
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    className="w-full bg-muted border border-border rounded-xl pl-10 pr-4 py-2.5 text-white text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
                <select
                  value={typeFilter}
                  onChange={(e) => {
                    setTypeFilter(e.target.value);
                    setPage(1);
                  }}
                  className="bg-muted border border-border rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="">Semua Tipe</option>
                  <option value="image/">Gambar</option>
                  <option value="video/">Video</option>
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="bg-muted border border-border rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="">Semua Status</option>
                  <option value="active">Aktif</option>
                  <option value="expired">Expired</option>
                </select>
                <Button variant="destructive" size="sm" onClick={handleCleanup}>
                  <Trash2 className="w-4 h-4 mr-2" />
                  Cleanup
                </Button>
              </div>
            </div>

            {/* Files Table */}
            <div className="glass rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left p-4 text-muted-foreground font-medium">File</th>
                      <th className="text-left p-4 text-muted-foreground font-medium hidden md:table-cell">Size</th>
                      <th className="text-left p-4 text-muted-foreground font-medium">IP</th>
                      <th className="text-left p-4 text-muted-foreground font-medium hidden lg:table-cell">Upload</th>
                      <th className="text-left p-4 text-muted-foreground font-medium">Status</th>
                      <th className="text-left p-4 text-muted-foreground font-medium">Durasi</th>
                      <th className="text-left p-4 text-muted-foreground font-medium hidden md:table-cell">Stats</th>
                      <th className="text-right p-4 text-muted-foreground font-medium">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {files.map((file) => (
                      <tr key={file.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            {/* Thumbnail */}
                            {file.mimeType.startsWith("image/") && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={`/api/file/${file.slug}`}
                                alt=""
                                className="w-10 h-10 rounded-lg object-cover bg-muted shrink-0"
                              />
                            )}
                            {file.mimeType.startsWith("video/") && (
                              <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                                <FileIcon className="w-4 h-4 text-muted-foreground" />
                              </div>
                            )}
                            <div>
                              <p className="text-white font-medium truncate max-w-[150px]">
                                {file.originalName}
                              </p>
                              <p className="text-muted-foreground text-xs">
                                {file.slug}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="p-4 text-muted-foreground hidden md:table-cell">
                          {formatFileSize(file.size)}
                        </td>
                        <td className="p-4 text-muted-foreground font-mono text-xs">
                          {file.uploadIp}
                        </td>
                        <td className="p-4 text-muted-foreground hidden lg:table-cell text-xs">
                          {formatDate(file.createdAt)}
                        </td>
                        <td className="p-4">
                          {file.isExpired ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-destructive/10 text-destructive text-xs">
                              <XCircle className="w-3 h-3" />
                              Expired
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-green-500/10 text-green-400 text-xs">
                              <CheckCircle className="w-3 h-3" />
                              Aktif
                            </span>
                          )}
                        </td>
                        <td className="p-4 text-muted-foreground text-xs whitespace-nowrap">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatRemaining(file.expiresAt, file.isPermanent)}
                          </span>
                        </td>
                        <td className="p-4 text-muted-foreground hidden md:table-cell text-xs">
                          <span title="Views">{file.views} views</span>
                          {" · "}
                          <span title="Downloads">{file.downloads} dl</span>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => copyLink(file.slug)}
                              className="p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-white"
                              title="Copy Link Media"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => copyStatsLink(file.statsToken)}
                              className="p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-white"
                              title="Copy Link Statistik"
                            >
                              <BarChart3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => window.open(`/f/${file.slug}`, "_blank")}
                              className="p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-white"
                              title="Open"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </button>
                            <select
                              onChange={(e) => {
                                if (e.target.value) {
                                  handleChangeExpiration(file.id, e.target.value);
                                  e.target.value = "";
                                }
                              }}
                              className="bg-transparent border-none text-muted-foreground text-xs p-2 rounded-lg hover:bg-muted cursor-pointer focus:outline-none"
                              defaultValue=""
                              title="Ubah Masa Aktif"
                            >
                              <option value="" disabled>⏱</option>
                              <option value="30d">30 Hari</option>
                              <option value="90d">90 Hari</option>
                              <option value="1y">1 Tahun</option>
                              <option value="permanent">Permanent</option>
                            </select>
                            <button
                              onClick={() => handleDelete(file.id, file.originalName)}
                              className="p-2 rounded-lg hover:bg-destructive/10 transition-colors text-muted-foreground hover:text-destructive"
                              title="Hapus Permanen"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {files.length === 0 && (
                      <tr>
                        <td colSpan={8} className="p-8 text-center text-muted-foreground">
                          Tidak ada file ditemukan.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="flex items-center justify-between p-4 border-t border-border">
                <p className="text-sm text-muted-foreground">
                  {totalItems > 0
                    ? `Menampilkan ${(page - 1) * PAGE_LIMIT + 1}-${Math.min(page * PAGE_LIMIT, totalItems)} dari ${totalItems} file · Halaman ${page} dari ${totalPages}`
                    : "Tidak ada data"}
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Prev
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </div>
          </>
        ) : (
          /* Settings Tab */
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-2xl mx-auto space-y-6"
          >
            <div>
              <h2 className="text-xl font-bold text-white mb-1">Pengaturan</h2>
              <p className="text-muted-foreground text-sm">
                Konfigurasi website, Telegram bot, dan upload settings. Perubahan di sini langsung berlaku di halaman utama.
              </p>
            </div>

            {settings && (
              <div className="space-y-6">
                {/* Site Settings */}
                <div className="glass rounded-2xl p-6 space-y-4">
                  <h3 className="text-white font-semibold flex items-center gap-2">
                    <Cloud className="w-4 h-4 text-primary" />
                    Website
                  </h3>
                  <div>
                    <label className="text-sm text-muted-foreground mb-1.5 block">
                      Nama Website
                    </label>
                    <input
                      type="text"
                      value={settings.siteName}
                      onChange={(e) =>
                        setSettingsState({ ...settings, siteName: e.target.value })
                      }
                      className="w-full bg-muted border border-border rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                </div>

                {/* Telegram Settings */}
                <div className="glass rounded-2xl p-6 space-y-4">
                  <h3 className="text-white font-semibold flex items-center gap-2">
                    <Settings className="w-4 h-4 text-primary" />
                    Telegram 2FA
                  </h3>
                  <div>
                    <label className="text-sm text-muted-foreground mb-1.5 block">
                      Bot Token
                    </label>
                    <input
                      type="password"
                      value={settings.telegramBotToken}
                      onChange={(e) =>
                        setSettingsState({ ...settings, telegramBotToken: e.target.value })
                      }
                      placeholder="123456789:ABCdefGHI..."
                      className="w-full bg-muted border border-border rounded-xl px-4 py-2.5 text-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Token bot dari @BotFather. Dipakai untuk kirim OTP login dan notifikasi.
                    </p>
                  </div>
                  <div>
                    <label className="text-sm text-muted-foreground mb-1.5 block">
                      Admin Chat ID (untuk kode OTP)
                    </label>
                    <input
                      type="text"
                      value={settings.telegramChatId}
                      onChange={(e) =>
                        setSettingsState({ ...settings, telegramChatId: e.target.value })
                      }
                      placeholder="123456789"
                      className="w-full bg-muted border border-border rounded-xl px-4 py-2.5 text-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                </div>

                {/* Notification Settings */}
                <div className="glass rounded-2xl p-6 space-y-4">
                  <h3 className="text-white font-semibold flex items-center gap-2">
                    <Bell className="w-4 h-4 text-primary" />
                    Notifikasi Telegram
                  </h3>
                  <div>
                    <label className="text-sm text-muted-foreground mb-1.5 block">
                      Chat ID untuk Notifikasi (login & upload alert)
                    </label>
                    <input
                      type="text"
                      value={settings.telegramAlertChatId}
                      onChange={(e) =>
                        setSettingsState({ ...settings, telegramAlertChatId: e.target.value })
                      }
                      placeholder="Kosongkan untuk pakai Admin Chat ID yang sama"
                      className="w-full bg-muted border border-border rounded-xl px-4 py-2.5 text-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Bisa diarahkan ke chat/grup berbeda dari OTP. Setiap ada login (berhasil/gagal)
                      dan setiap ada file diupload, notifikasi (lengkap dengan IP) akan dikirim ke sini.
                    </p>
                  </div>
                </div>

                {/* Upload Settings */}
                <div className="glass rounded-2xl p-6 space-y-4">
                  <h3 className="text-white font-semibold flex items-center gap-2">
                    <FileIcon className="w-4 h-4 text-primary" />
                    Upload
                  </h3>
                  <div>
                    <label className="text-sm text-muted-foreground mb-1.5 block">
                      Ekstensi yang diizinkan (pisahkan dengan koma)
                    </label>
                    <input
                      type="text"
                      value={settings.allowedExtensions}
                      onChange={(e) =>
                        setSettingsState({ ...settings, allowedExtensions: e.target.value })
                      }
                      placeholder="jpg,jpeg,png,gif,webp,mp4,webm,mov"
                      className="w-full bg-muted border border-border rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Contoh: jpg,jpeg,png,gif,webp,mp4,webm,mov
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm text-muted-foreground mb-1.5 block">
                        Maks ukuran file (MB)
                      </label>
                      <input
                        type="number"
                        value={settings.maxFileSizeMB}
                        onChange={(e) =>
                          setSettingsState({ ...settings, maxFileSizeMB: e.target.value })
                        }
                        className="w-full bg-muted border border-border rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        Langsung berlaku di halaman utama setelah disimpan.
                      </p>
                    </div>
                    <div>
                      <label className="text-sm text-muted-foreground mb-1.5 block">
                        Maks upload/IP/hari
                      </label>
                      <input
                        type="number"
                        value={settings.maxUploadPerIpPerDay}
                        onChange={(e) =>
                          setSettingsState({ ...settings, maxUploadPerIpPerDay: e.target.value })
                        }
                        className="w-full bg-muted border border-border rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>
                  </div>
                </div>

                {/* Save */}
                <Button
                  onClick={handleSaveSettings}
                  className="w-full"
                  size="lg"
                  disabled={savingSettings}
                >
                  {savingSettings ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Menyimpan...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 mr-2" />
                      Simpan Pengaturan
                    </>
                  )}
                </Button>
              </div>
            )}
          </motion.div>
        )}
      </div>
    </main>
  );
}
