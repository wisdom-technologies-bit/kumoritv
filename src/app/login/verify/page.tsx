import Link from "next/link";
import { MailCheck } from "lucide-react";

export default function VerifyPage() {
  return <main className="shell" style={{minHeight:"100vh",display:"grid",placeItems:"center"}}>
    <section className="glass" style={{width:"min(440px,100%)",padding:34,borderRadius:26,textAlign:"center"}}>
      <MailCheck size={42} color="var(--mint)" style={{margin:"0 auto 18px"}}/>
      <div className="eyebrow">ONE MORE LITTLE STEP</div>
      <h1 style={{fontFamily:"Space Grotesk",fontSize:30}}>Check your inbox.</h1>
      <p className="sub" style={{fontSize:13,lineHeight:1.7}}>If the address is registered, a secure sign-in link is on its way. You can close this page after checking your email.</p>
      <Link href="/login" className="btn" style={{display:"inline-block",marginTop:20}}>Back to sign in</Link>
    </section>
  </main>;
}