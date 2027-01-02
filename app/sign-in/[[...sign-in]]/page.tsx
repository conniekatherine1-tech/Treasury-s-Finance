import { SignIn } from "@clerk/nextjs";

export default function SignInPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#080E1A] p-4">
      <SignIn routing="path" path="/sign-in" fallbackRedirectUrl="/portal" />
    </main>
  );
}
