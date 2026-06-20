"use client";

import { useEffect, useState } from "react";
import { getFileCategory } from "@/lib/utils";

interface FileInfo {
  mimeType: string;
  originalName: string;
}

/**
 * Pure full preview: just the image/video, filling the screen, no header,
 * no buttons, nothing else. Meant for embedding or for people who just
 * want to see the content without any surrounding UI.
 */
export function FullPreview({ slug }: { slug: string }) {
  const [file, setFile] = useState<FileInfo | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch(`/api/file/${slug}/info`)
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then(setFile)
      .catch(() => setError(true));
  }, [slug]);

  if (error) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center text-white/60 text-sm">
        File tidak tersedia.
      </div>
    );
  }

  if (!file) {
    return <div className="min-h-screen bg-black" />;
  }

  const category = getFileCategory(file.mimeType);
  const fileUrl = `/api/file/${slug}`;

  return (
    <div className="min-h-screen bg-black flex items-center justify-center">
      {category === "image" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={fileUrl}
          alt={file.originalName}
          className="max-w-full max-h-screen w-auto h-auto object-contain"
        />
      )}
      {category === "video" && (
        <video
          src={fileUrl}
          controls
          autoPlay
          className="max-w-full max-h-screen w-auto h-auto"
        />
      )}
    </div>
  );
}
