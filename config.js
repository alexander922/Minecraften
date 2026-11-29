/* Minecraften 2026 - licenza CC0 1.0 (pubblico dominio).
   Configurazione pubblica del client Supabase ("Game server 1").
   La chiave "anon" e' pensata per stare nel browser: la sicurezza e' garantita
   dalle policy RLS definite in supabase/minecraften.sql. */
window.MK_CONFIG = {
  supabaseUrl: "https://qaibtswumlkabdzvrkcn.supabase.co",
  supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFhaWJ0c3d1bWxrYWJkenZya2NuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUwMDI1OTksImV4cCI6MjExMDU3ODU5OX0.9gO9tS76-RqM9BRfZGE9Ob56NZ94XhJY7RIHCT7PkfI"
};
/* Carica il modulo mappe/votazione prima dello script inline del gioco. */
document.write('<script src="maps.js?v=1"><\/script>');
