import type { SupabaseClient } from "@supabase/supabase-js";

type Photo = { id: string; avatar_path?: string | null; avatar_url: string | null };

export function photoPath(profile: Photo) {
  let path = profile.avatar_path;
  if (!path && profile.avatar_url) {
    try {
      const url = new URL(profile.avatar_url);
      if (url.origin !== new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).origin) return null;
      path = decodeURIComponent(url.pathname.replace(/^\/storage\/v1\/object\/public\/avatars\//, ""));
    } catch {
      return null;
    }
  }
  if (!path?.startsWith(profile.id + "/")) return null;
  return /^avatar[\w-]*\.(jpe?g|png|webp|gif|heic|heif|avif)$/i.test(path.slice(profile.id.length + 1))
    ? path : null;
}

// Resolve each object once per page. Never persist expiring URLs.
export async function resolvePhotos(client: SupabaseClient, profiles: (Photo | null)[]) {
  const paths = new Set<string>();
  for (const profile of profiles) {
    if (!profile) continue;
    const path = photoPath(profile);
    if (path) paths.add(path);
  }
  if (!paths.size) return;
  const { data, error } = await client.storage.from("avatars").createSignedUrls([...paths], 3600);
  if (error) console.error("Avatar signing failed", error.message);
  const urls = new Map(data?.map(item => [item.path, item.signedUrl]));
  for (const profile of profiles) {
    if (!profile) continue;
    const path = photoPath(profile);
    if (path) profile.avatar_url = urls.get(path) || profile.avatar_url;
  }
}
