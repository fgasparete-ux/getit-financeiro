import { createClient } from "@supabase/supabase-js";
// Aceita a URL com ou sem "/rest/v1" no final (ex.: copiada da página Data API)
const url = (import.meta.env.VITE_SUPABASE_URL || "").trim().replace(/\/rest\/v1\/?$/, "").replace(/\/$/, "");
const key = (import.meta.env.VITE_SUPABASE_KEY || "").trim();
export const configurado = Boolean(url && key);
export const supabase = configurado ? createClient(url, key) : null;
