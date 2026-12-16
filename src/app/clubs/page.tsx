import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { SignOutButton } from "@/components/sign-out-button";

export default async function ClubsPage() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    redirect("/sign-in");
  }

  return (
    <main className="p-4">
      <h1>Clubs</h1>
      <p>Signed in as {session.user.name}</p>
      <SignOutButton />
    </main>
  );
}
