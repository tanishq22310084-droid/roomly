import { SignIn } from "@clerk/nextjs";

export default function SignInPage() {
  return (
    <main className="auth-screen">
      <SignIn appearance={{ variables: { colorPrimary: "#12213A" } }} fallbackRedirectUrl="/dashboard" />
    </main>
  );
}
