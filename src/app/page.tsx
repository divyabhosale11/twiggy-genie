"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import "./genie.css";

const CITIES = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"];
type Profile = { name: string; address: string; city: string; diet: string; allergens: string[]; budget: number };
type Cart = { restaurant_name: string | null; items: { dish_id: string; name: string; quantity: number; line_total: number }[]; total: number; eta_minutes: number | null };
const SUGGESTIONS = ["Order something spicy under ₹300 that arrives in 30 minutes", "Show me the best-rated biryani near me", "Track my last order"];

async function api(path: string, token: string, init: RequestInit = {}) {
  const r = await fetch(path, { ...init, headers: { "content-type": "application/json", Authorization: `Bearer ${token}`, ...(init.headers ?? {}) } });
  return r.json();
}

function Auth({ onToken }: { onToken: (t: string) => void }) {
  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [f, setF] = useState({ name: "", email: "", password: "", city: "Pune", address: "", diet: "veg", allergens: "", budget: "500" });
  const [err, setErr] = useState("");
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  async function submit() {
    setErr("");
    const body = mode === "login" ? { email: f.email, password: f.password }
      : { ...f, allergens: f.allergens.split(",").map((s) => s.trim()).filter(Boolean), budget: Number(f.budget) };
    const r = await fetch(`/api/auth/${mode}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json();
    if (j.token) onToken(j.token); else setErr(typeof j.error === "string" ? j.error : "Please check the form (password needs 8+ characters).");
  }
  return (
    <div className="g-wrap"><div className="g-card g-auth g-form">
      <h1 style={{ margin: 0 }}>🍽️ Twiggy Genie</h1>
      <div className="g-muted">Order food by chatting. Your diet and allergens are enforced on every order.</div>
      {mode === "signup" && <><label>Name</label><input value={f.name} onChange={set("name")} /></>}
      <label>Email</label><input value={f.email} onChange={set("email")} />
      <label>Password</label><input type="password" value={f.password} onChange={set("password")} />
      {mode === "signup" && <>
        <label>City</label><select value={f.city} onChange={set("city")}>{CITIES.map((c) => <option key={c}>{c}</option>)}</select>
        <label>Address</label><input value={f.address} onChange={set("address")} />
        <label>Diet</label><select value={f.diet} onChange={set("diet")}><option value="veg">Vegetarian</option><option value="eggetarian">Eggetarian</option><option value="jain">Jain</option><option value="nonveg">Non-veg</option></select>
        <label>Allergens (comma separated, e.g. peanut, dairy)</label><input value={f.allergens} onChange={set("allergens")} />
        <label>Default budget (₹)</label><input value={f.budget} onChange={set("budget")} />
      </>}
      {err && <div style={{ color: "#b00", fontSize: 13 }}>{err}</div>}
      <button className="g-btn" onClick={submit}>{mode === "login" ? "Log in" : "Create account"}</button>
      <button className="g-btn alt" onClick={() => setMode(mode === "login" ? "signup" : "login")}>{mode === "login" ? "New here? Sign up" : "Have an account? Log in"}</button>
    </div></div>
  );
}

function ProfilePanel({ token, profile, onSaved }: { token: string; profile: Profile; onSaved: () => void }) {
  const [p, setP] = useState({ ...profile, allergens: profile.allergens.join(", ") });
  const [saved, setSaved] = useState(false);
  const set = (k: string) => (e: any) => { setSaved(false); setP({ ...p, [k]: e.target.value }); };
  async function save() {
    await api("/api/me", token, { method: "PATCH", body: JSON.stringify({ address: p.address, city: p.city, diet: p.diet, budget: Number(p.budget), allergens: p.allergens.split(",").map((s) => s.trim()).filter(Boolean) }) });
    setSaved(true); onSaved();
  }
  return (
    <div className="g-card g-form"><b>Your profile</b>
      <label>City</label><select value={p.city} onChange={set("city")}>{CITIES.map((c) => <option key={c}>{c}</option>)}</select>
      <label>Diet</label><select value={p.diet} onChange={set("diet")}><option value="veg">Vegetarian</option><option value="eggetarian">Eggetarian</option><option value="jain">Jain</option><option value="nonveg">Non-veg</option></select>
      <label>Allergens</label><input value={p.allergens} onChange={set("allergens")} />
      <label>Budget (₹)</label><input value={p.budget} onChange={set("budget")} />
      <label>Address</label><input value={p.address} onChange={set("address")} />
      <button className="g-btn alt" onClick={save}>{saved ? "Saved ✓" : "Save profile"}</button>
    </div>
  );
}

function Chat({ token, onLogout }: { token: string; onLogout: () => void }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [cart, setCart] = useState<Cart | null>(null);
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const transport = useMemo(() => new DefaultChatTransport({ api: "/api/chat", headers: { Authorization: `Bearer ${token}` } }), [token]);
  const { messages, sendMessage, status, error } = useChat({ transport });

  const loadProfile = useCallback(async () => { const j = await api("/api/me", token); if (j.city) setProfile(j); else onLogout(); }, [token, onLogout]);
  const loadCart = useCallback(async () => { const j = await api("/api/cart", token); if (j.items) setCart(j); }, [token]);
  useEffect(() => { loadProfile(); loadCart(); }, [loadProfile, loadCart]);
  useEffect(() => { if (status === "ready") loadCart(); }, [status, loadCart]); // live cart panel
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, status]);

  const busy = status === "submitted" || status === "streaming";
  const send = (text: string) => { if (text.trim() && !busy) { sendMessage({ text }); setInput(""); } };

  // Show Yes/No buttons when the last assistant turn ended with a preview or a high-value question.
  const last: any = messages[messages.length - 1];
  const parts: any[] = last?.role === "assistant" ? last.parts : [];
  const askedToConfirm = !busy && (
    (parts.some((p) => p.type === "tool-preview_order" && p.state === "output-available" && p.output?.confirmation_id) && !parts.some((p) => p.type === "tool-place_order" && p.output?.status)) ||
    parts.some((p) => p.type === "tool-place_order" && ["NEEDS_HIGH_VALUE_CONFIRMATION", "USER_CONFIRMATION_REQUIRED"].includes(p.output?.error)));

  return (
    <div className="g-wrap">
      <div className="g-top"><div><h1>🍽️ Twiggy Genie</h1><small>{profile ? `${profile.city} · ${profile.diet} · avoids: ${profile.allergens.join(", ") || "nothing"}` : "loading…"}</small></div>
        <button className="g-btn alt" onClick={onLogout}>Log out</button></div>
      <div className="g-grid">
        <div className="g-card g-chat">
          <div className="g-msgs">
            {messages.length === 0 && <div className="g-muted">Try one of these:<div className="g-chips">{SUGGESTIONS.map((s) => <button key={s} className="g-chip" onClick={() => send(s)}>{s}</button>)}</div></div>}
            {messages.map((m) => (m.parts as any[]).map((p, i) => {
              if (p.type === "text" && p.text) return <div key={m.id + i} className={`g-msg ${m.role === "user" ? "g-user" : "g-bot"}`}>{p.text}</div>;
              if (typeof p.type === "string" && p.type.startsWith("tool-")) {
                const failed = p.state === "output-error" || p.output?.error;
                return (
                  <details key={m.id + i} className={`g-tool ${failed ? "g-err" : ""}`}>
                    <summary>🔧 {p.type.slice(5)} {p.state === "output-available" ? (failed ? `✗ ${p.output?.error ?? "error"}` : "✓") : "…"}</summary>
                    <pre>{JSON.stringify({ input: p.input, output: p.output ?? p.errorText }, null, 2)}</pre>
                  </details>);
              }
              return null;
            }))}
            {busy && <div className="g-muted">Genie is thinking…</div>}
            {error && <div className="g-muted" style={{ color: "#b00" }}>Something went wrong: {error.message.slice(0, 200)}</div>}
            <div ref={endRef} />
          </div>
          {askedToConfirm && <div className="g-row"><button className="g-btn" onClick={() => send("Yes, place the order.")}>Yes, place the order</button><button className="g-btn alt" onClick={() => send("No, I want to change something.")}>No, change something</button></div>}
          <form className="g-row" onSubmit={(e) => { e.preventDefault(); send(input); }}>
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="e.g. veg biryani under ₹300, no peanuts…" />
            <button className="g-btn" disabled={busy}>Send</button>
          </form>
        </div>
        <div className="g-side">
          <div className="g-card g-cart"><b>Your cart</b>
            {cart && cart.items.length ? <>
              <div className="g-muted">{cart.restaurant_name} · about {cart.eta_minutes} min</div>
              <ul>{cart.items.map((i) => <li key={i.dish_id}><span>{i.quantity} × {i.name}</span><span>₹{i.line_total}</span></li>)}</ul>
              <div className="g-total"><span>Total</span><span>₹{cart.total}</span></div>
            </> : <div className="g-muted">Empty. Ask Genie to order something.</div>}
          </div>
          {profile && <ProfilePanel token={token} profile={profile} onSaved={loadProfile} />}
        </div>
      </div>
    </div>
  );
}

export default function Page() {
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => { setToken(localStorage.getItem("twiggy_token")); setReady(true); }, []);
  const login = (t: string) => { localStorage.setItem("twiggy_token", t); setToken(t); };
  const logout = useCallback(() => { localStorage.removeItem("twiggy_token"); setToken(null); }, []);
  if (!ready) return null;
  return token ? <Chat token={token} onLogout={logout} /> : <Auth onToken={login} />;
}
