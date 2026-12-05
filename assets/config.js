window.APP_CONFIG = {
  SUPABASE_URL: 'https://hrqbojhznrahufgejmtv.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_hs54cgHBXz5d48TGvU0Fug_Pkxg5gzX'
};
// Niche wali ye lines ensure karengi ki window.sb har page par ban jaye:
function initSupabase() {
  if (!window.sb && window.supabase) {
    window.sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
}
initSupabase();
document.addEventListener("DOMContentLoaded", initSupabase);
