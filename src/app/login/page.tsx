import { signIn } from "@/auth";
import { ArrowLeft, Sparkles } from "lucide-react";
import Link from "next/link";

export default function LoginPage() {
  async function google() { "use server"; await signIn("google", { redirectTo: "/" }); }
  async function discord() { "use server"; await signIn("discord", { redirectTo: "/" }); }
  async function anilist() { "use server"; await signIn("anilist", { redirectTo: "/" }); }
  async function email(formData: FormData) {
    "use server";
    const address = String(formData.get("email") || "").trim();
    if (!address) return;
    await signIn("resend", { email: address, redirectTo: "/" });
  }
  return <main className="shell" style={{minHeight:"100vh",display:"grid",placeItems:"center"}}>
    <section className="glass" style={{width:"min(440px,100%)",padding:32,borderRadius:26}}>
      <Link href="/" className="meta"><ArrowLeft size={14} style={{display:"inline",verticalAlign:"middle"}}/> Back to KumoriTV</Link>
      <div style={{marginTop:28}} className="eyebrow"><Sparkles size={13} style={{display:"inline",verticalAlign:"middle"}}/> YOUR NEXT WORLD AWAITS</div>
      <h1 style={{fontFamily:"Space Grotesk",fontSize:34,letterSpacing:-1.5,marginBottom:8}}>Welcome back.</h1>
      <p className="sub" style={{fontSize:13,lineHeight:1.7}}>Sign in to keep your watchlist, history and anime progress together.</p>
      <div style={{display:"grid",gap:10,marginTop:25}}>
        <form action={google}><button className="btn" style={{width:"100%"}}>Continue with Google</button></form>
        <form action={discord}><button className="btn" style={{width:"100%"}}>Continue with Discord</button></form>
        <form action={anilist}><button className="btn" style={{width:"100%"}}>Continue with AniList</button></form>
      </div>
      <div style={{display:"flex",alignItems:"center",gap:12,margin:"22px 0",color:"var(--muted)",fontSize:11}}><span style={{height:1,background:"var(--line)",flex:1}}/>OR USE EMAIL<span style={{height:1,background:"var(--line)",flex:1}}/></div>
      <form action={email} style={{display:"grid",gap:10}}>
        <input name="email" type="email" required placeholder="you@example.com" style={{padding:"13px 15px",borderRadius:12,border:"1px solid var(--line)",background:"#ffffff0a",color:"white",outline:"none"}}/>
        <button className="btn primary" type="submit">Email me a sign-in link</button>
      </form>
      <p className="meta" style={{lineHeight:1.6,marginTop:18}}>New to KumoriTV? <Link href="/register" style={{color:"var(--mint)",fontWeight:700}}>Create an account</Link>.</p>
      <p className="meta" style={{lineHeight:1.6,marginTop:18}}>By continuing, you agree to use KumoriTV respectfully. Your account data is stored securely.</p>
    </section>
  </main>;
}