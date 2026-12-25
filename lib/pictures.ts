/** Private bucket for personal pictures; its rules are in supabase/schema.sql. */
export const HERO_BUCKET = "heroes";
export const heroPath = (userId: string) => `${userId}/hero.jpg`;
