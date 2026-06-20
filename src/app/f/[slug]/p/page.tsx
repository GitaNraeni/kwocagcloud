import { FullPreview } from "@/components/full-preview";

export default function FullPreviewPage({
  params,
}: {
  params: { slug: string };
}) {
  return <FullPreview slug={params.slug} />;
}
