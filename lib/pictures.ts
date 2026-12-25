/** Private bucket for personal pictures; its rules are in supabase/schema.sql. */
export const HERO_BUCKET = "heroes";
/** One fixed name per person, whether the picture is WebP or JPEG, so a new one always replaces the old one. */
export const heroPath = (userId: string) => `${userId}/hero.jpg`;
