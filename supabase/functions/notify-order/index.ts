// Sends a phone/computer notification to the Elouve team when a new order comes in.
//
// Called three ways:
//  1. By the database trigger on every new order: header x-elouve-secret + { order_id }.
//  2. By a signed-in team member from the admin: Authorization: Bearer <their token> + { action: "test" }
//     sends a test notification to that person's own devices; { action: "key" } returns the public key.
//  3. With the secret + { action: "key" } (setup check).
// The Web Push key pair is created on the first run and kept in the database vault; it never leaves the server.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const url = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const sb = createClient(url, serviceKey, { auth: { persistSession: false } });

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const SRC: Record<string, string> = { web: "من الموقع", whatsapp: "من واتساب", instagram: "من إنستجرام", facebook: "من فيسبوك", phone: "بالتليفون", store: "من المحل", other: "" };
const PAY: Record<string, string> = { cod: "الدفع عند الاستلام", instapay: "إنستاباي (مستني تأكيد)", vodafone: "فودافون كاش (مستني تأكيد)" };
const GOV: Record<string, string> = { Cairo: "القاهرة", Giza: "الجيزة", Alexandria: "الإسكندرية", Qalyubia: "القليوبية", Sharqia: "الشرقية", Dakahlia: "الدقهلية", Gharbia: "الغربية", Monufia: "المنوفية", Beheira: "البحيرة", "Kafr El Sheikh": "كفر الشيخ", Damietta: "دمياط", "Port Said": "بورسعيد", Ismailia: "الإسماعيلية", Suez: "السويس", Fayoum: "الفيوم", "Beni Suef": "بني سويف", Minya: "المنيا", Assiut: "أسيوط", Sohag: "سوهاج", Qena: "قنا", Luxor: "الأقصر", Aswan: "أسوان", "Red Sea": "البحر الأحمر", "New Valley": "الوادي الجديد", Matrouh: "مطروح", "North Sinai": "شمال سيناء", "South Sinai": "جنوب سيناء" };
const money = (n: number) => Number(n || 0).toLocaleString("en-US") + " ج.م";

async function config() {
  const { data, error } = await sb.rpc("push_config");
  if (error) throw error;
  let cfg = data as { public: string | null; private: string | null; subject: string; secret: string };
  if (!cfg.public || !cfg.private) {
    const k = webpush.generateVAPIDKeys();
    await sb.rpc("push_store_keys", { p_public: k.publicKey, p_private: k.privateKey });
    const again = await sb.rpc("push_config");
    if (again.error) throw again.error;
    cfg = again.data;
  }
  return cfg;
}

async function send(cfg: { public: string; private: string; subject: string }, targets: { endpoint: string; p256dh: string; auth: string }[], payload: unknown) {
  webpush.setVapidDetails(cfg.subject, cfg.public, cfg.private);
  let sent = 0, removed = 0, failed = 0;
  await Promise.all(targets.map(async (t) => {
    try {
      await webpush.sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, JSON.stringify(payload), { TTL: 6 * 3600, urgency: "high" });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) { await sb.rpc("push_forget", { p_endpoint: t.endpoint }); removed++; }
      else { failed++; console.error("push failed", code, String((e as Error).message || e).slice(0, 200)); }
    }
  }));
  return { sent, removed, failed };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { /* empty body */ }

  try {
    const cfg = await config();
    const bySecret = req.headers.get("x-elouve-secret") === cfg.secret && !!cfg.secret;

    // 1. New order (from the database trigger).
    if (bySecret && body.order_id) {
      const { data: o, error } = await sb.from("orders")
        .select("id,order_no,total,customer_name,governorate,city,source,payment_method,order_items(qty)")
        .eq("id", body.order_id).single();
      if (error || !o) return json({ error: "order_not_found" }, 404);
      const pieces = (o.order_items || []).reduce((a: number, i: { qty: number }) => a + i.qty, 0);
      const { data: targets } = await sb.rpc("push_targets", { p_user: null });
      const payload = {
        title: `🛍️ أوردر جديد ${SRC[o.source] || ""}`.trim(),
        body: `${o.customer_name} · ${GOV[o.governorate] || o.governorate}${o.city ? "، " + o.city : ""}\n${pieces} قطعة · ${money(o.total)} · ${PAY[o.payment_method] || ""}`,
        tag: "order-" + o.id,
        url: "./#orders/open",
      };
      return json(await send(cfg, targets || [], payload));
    }

    // 2/3. Requests from the admin (signed-in team member) or setup checks.
    let userId: string | null = null;
    const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    if (token && !bySecret) {
      const { data } = await sb.auth.getUser(token);
      userId = data?.user?.id ?? null;
    }
    if (!bySecret && !userId) return json({ error: "not_allowed" }, 401);
    if (body.action === "key") return json({ key: cfg.public });
    if (body.action === "test" && userId) {
      const { data: targets } = await sb.rpc("push_targets", { p_user: userId });
      if (!targets || !targets.length) return json({ sent: 0, error: "no_devices" });
      return json(await send(cfg, targets, { title: "🔔 التنبيهات شغالة", body: "هيوصلك إشعار هنا مع كل أوردر جديد.", tag: "test", url: "./#orders" }));
    }
    if (body.action === "test_endpoint" && bySecret && typeof body.endpoint === "string") {
      // Setup check from the database: sends one encrypted message to a given endpoint.
      return json(await send(cfg, [{ endpoint: body.endpoint as string, p256dh: String(body.p256dh), auth: String(body.auth) }], { title: "test", body: "test" }));
    }
    return json({ error: "bad_request" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: "server" }, 500);
  }
});
