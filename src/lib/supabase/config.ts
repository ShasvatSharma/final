export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey) return false;
  if (url.includes("your-project-id") || anonKey.includes("your-supabase-anon-key")) {
    return false;
  }

  return url.startsWith("https://") || url.startsWith("http://");
}
