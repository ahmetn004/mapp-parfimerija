const { createClient } = require('@supabase/supabase-js');

const options = { auth: { persistSession: false, autoRefreshToken: false } };

const supabaseAdmin = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  options,
);
const supabaseAnon = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY,
  options,
);

// Nov klijent za svaku prijavu i obnovu tokena: auth pozivi pamte sesiju korisnika u
// klijentu, pa dijeljeni klijent ne smije dobiti tuđu sesiju (inače upiti idu kao taj korisnik).
const createAuthClient = () => createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY,
  options,
);

module.exports = { supabaseAdmin, supabaseAnon, createAuthClient };
