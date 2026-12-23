import { publicPage } from "@/lib/seo";
import { getCurrentUser } from "@/server/auth";
import Partner from "@/views/Partner";

export const metadata = publicPage({
  title: "Support",
  description: "Give to YBFI. Your giving helps us spread the gospel and change lives.",
  path: "/partner",
});

/** Open to everyone, so that people can give without an account. */
export default async function Page() {
  return <Partner signedIn={Boolean(await getCurrentUser())} />;
}
