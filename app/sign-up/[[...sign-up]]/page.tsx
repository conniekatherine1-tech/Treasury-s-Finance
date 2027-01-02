import { SignUp } from "@clerk/nextjs";

export default function SignUpPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#080E1A] p-4">
      <SignUp routing="path" path="/sign-up" fallbackRedirectUrl="/portal" />
    </main>
  );
}
