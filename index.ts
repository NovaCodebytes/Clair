import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigin = "https://novacodebytes.github.io";
const corsHeaders = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const reply = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });
const validUsername = (value: unknown): value is string =>
  typeof value === "string" && /^[a-z0-9_]{3,20}$/.test(value);

const url = Deno.env.get("SUPABASE_URL");
const publishableKeys = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}");
const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
const publishableKey = publishableKeys.default || Deno.env.get("SUPABASE_ANON_KEY");
const secretKey = secretKeys.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

if (!url || !publishableKey || !secretKey) {
  throw new Error("Supabase function keys are not configured");
}

const publicClient = () => createClient(url, publishableKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const admin = createClient(url, secretKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function getSignedInUser(request: Request) {
  const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  return error ? null : data.user;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return reply({ ok: false, error: "Method not allowed" }, 405);
  if (request.headers.get("origin") !== allowedOrigin) {
    return reply({ ok: false, error: "Origin not allowed" }, 403);
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return reply({ ok: false, error: "Invalid request" }, 400);
  }

  const action = body.action;

  if (action === "signup") {
    const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!validUsername(username)) {
      return reply({ ok: false, error: "Le nom doit contenir 3 à 20 lettres, chiffres ou _" });
    }
    if (!email || password.length < 6) {
      return reply({ ok: false, error: "Vérifie ton adresse e-mail et ton mot de passe." });
    }

    // Clear abandoned reservations if a signup request was interrupted mid-flight.
    const staleBefore = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    await admin.from("clair_usernames").delete().is("user_id", null).lt("created_at", staleBefore);

    // Reserve the unique username before creating the Auth user to prevent races.
    const { error: reserveError } = await admin.from("clair_usernames").insert({ username });
    if (reserveError) {
      return reply({ ok: false, error: reserveError.code === "23505" ? "Ce nom d’utilisateur est déjà pris." : "Impossible de réserver ce nom d’utilisateur." });
    }

    const { data, error } = await publicClient().auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: "https://novacodebytes.github.io/Clair/confirm.html",
        data: { username, display_name: username },
      },
    });
    if (error || !data.user || (data.user.identities && data.user.identities.length === 0)) {
      await admin.from("clair_usernames").delete().eq("username", username).is("user_id", null);
      return reply({ ok: false, error: error?.message || "Inscription impossible. Vérifie les informations saisies." });
    }

    const { error: linkError } = await admin.from("clair_usernames")
      .update({ user_id: data.user.id }).eq("username", username).is("user_id", null);
    if (linkError) {
      await admin.auth.admin.deleteUser(data.user.id);
      await admin.from("clair_usernames").delete().eq("username", username);
      return reply({ ok: false, error: "Impossible de terminer la création du compte." });
    }
    return reply({ ok: true, username, session: data.session });
  }

  if (action === "login") {
    const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!validUsername(username) || !password) {
      return reply({ ok: false, error: "Nom d’utilisateur ou mot de passe incorrect." });
    }
    const { data: profile } = await admin.from("clair_usernames")
      .select("user_id").eq("username", username).maybeSingle();
    if (!profile?.user_id) {
      // Exercise the same password-auth path for unknown usernames and keep the response generic.
      await publicClient().auth.signInWithPassword({ email: "unknown@clair.invalid", password });
      return reply({ ok: false, error: "Nom d’utilisateur ou mot de passe incorrect." });
    }
    const { data: account } = await admin.auth.admin.getUserById(profile.user_id);
    if (!account.user?.email) {
      return reply({ ok: false, error: "Nom d’utilisateur ou mot de passe incorrect." });
    }
    const { data, error } = await publicClient().auth.signInWithPassword({ email: account.user.email, password });
    if (error || !data.session) {
      return reply({ ok: false, error: "Nom d’utilisateur ou mot de passe incorrect." });
    }
    return reply({ ok: true, username, session: data.session });
  }

  if (action === "get_username" || action === "update_username") {
    const user = await getSignedInUser(request);
    if (!user) return reply({ ok: false, error: "Reconnecte-toi puis réessaie." }, 401);

    if (action === "get_username") {
      const { data } = await admin.from("clair_usernames")
        .select("username").eq("user_id", user.id).maybeSingle();
      return reply({ ok: true, username: data?.username || user.user_metadata?.username || "" });
    }

    const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
    if (!validUsername(username)) {
      return reply({ ok: false, error: "Utilise 3 à 20 lettres minuscules, chiffres ou _." });
    }
    const { error } = await admin.from("clair_usernames")
      .upsert({ username, user_id: user.id }, { onConflict: "user_id" });
    if (error) {
      return reply({ ok: false, error: error.code === "23505" ? "Ce nom d’utilisateur est déjà pris." : "Impossible de modifier le nom d’utilisateur." });
    }
    await admin.auth.admin.updateUserById(user.id, {
      user_metadata: { ...user.user_metadata, username, display_name: username },
    });
    return reply({ ok: true, username });
  }

  return reply({ ok: false, error: "Action inconnue." }, 400);
});
