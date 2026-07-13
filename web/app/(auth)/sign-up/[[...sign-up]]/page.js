import { SignUp } from "@clerk/nextjs";

export default function SignUpPage() {
  return (
    <main className="auth-screen">
      <SignUp appearance={{ variables: { colorPrimary: "#12213A" } }} fallbackRedirectUrl="/onboarding" />
    </main>
  );
}
