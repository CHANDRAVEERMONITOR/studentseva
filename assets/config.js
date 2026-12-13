window.SUPABASE_URL = "https://hrqbojhznrahufgejmtv.supabase.co";
window.SUPABASE_ANON_KEY = "sb_publishable_hs54cgHBXz5d48TGvU0Fug_Pkxg5gzX";

window.getSb = function () {
  if (!window.sb && window.supabase && window.SUPABASE_URL && window.SUPABASE_ANON_KEY) {
    window.sb = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
  }
  return window.sb;
};

window.getSb();
