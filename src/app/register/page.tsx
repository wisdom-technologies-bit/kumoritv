import { signIn } from "@/auth";
import { ArrowLeft, UserRoundPlus, Mail } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

type RegisterPageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const params = await searchParams;

  async function registerWithEmail(formData: FormData) {
    "use server";
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      redirect("/register?error=invalid-email");
    }
    await signIn("resend", { email, redirectTo: "/?welcome=1" });
  }

  return <main className="shell" style={{minHeight:"100vh",display:"grid",placeItems:"center"}}>
    <section className="glass" style={{width:"min(440px,100%)",padding:32,borderRadius:26}}>
      <Link href="/" className="meta"><ArrowLeft size={14} style={{display:"inline",verticalAlign:"middle"}}/> Back to KumoriTV</Link>
      <div style={{marginTop:28}} className="eyebrow"><UserRoundPlus size={13} style={{display:"inline",verticalAlign:"middle"}}/> JOIN THE COMMUNITY</div>
      <h1 style={{fontFamily:"Space Grotesk",fontSize:34,letterSpacing:-1.5,marginBottom:8}}>Create your account.</h1>
      <p className="sub" style={{fontSize:13,lineHeight:1.7}}>Start your KumoriTV library. We use passwordless email sign-in, so there is no password to create or remember.</p>
      {params.error === "invalid-email" && <p role="alert" style={{marginTop:16,padding:11,borderRadius:10,background:"rgba(239,164,197,.1)",color:"#ffb7cc",fontSize:12}}>Enter a valid email address to continue.</p>}
      <form action={registerWithEmail} style={{display:"grid",gap:11,marginTop:24}}>
        <label htmlFor="register-email" className="meta">EMAIL ADDRESS</label>
        <input id="register-email" name="email" type="email" autoComplete="email" inputMode="email" maxLength={254} required placeholder="you@example.com" style={{padding:"13px 15px",borderRadius:12,border:"1px solid var(--line)",background:"#ffffff0a",color:"white",outline:"none"}}/>
        <button className="btn primary" type="submit"><Mail size={15} style={{display:"inline",verticalAlign:"middle",marginRight:7}}/>Email me a secure sign-up link</button>
      </form>
      <p className="meta" style={{lineHeight:1.6,marginTop:18}}>We will only create or sign in to your account after you verify the email link. Already registered? <Link href="/login" style={{color:"var(--mint)",fontWeight:700}}>Sign in</Link>.</p>
    </section>
  </main>;
}
