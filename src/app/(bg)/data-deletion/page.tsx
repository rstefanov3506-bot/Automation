import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { LegalPage } from "@/components/PrivacyPolicy";
import { dataDeletion } from "@/lib/legal";
import { pageMeta } from "@/lib/site";

const title = `${dataDeletion.bg.title} | Noxlytics`;

export const metadata: Metadata = {
  title,
  ...pageMeta("/data-deletion", "bg", { title }),
};

export default function Page() {
  return (
    <div className="flex min-h-screen flex-col text-foreground">
      <SiteHeader locale="bg" altHref="/en/data-deletion" />
      <LegalPage doc={dataDeletion.bg} />
      <SiteFooter locale="bg" />
    </div>
  );
}
