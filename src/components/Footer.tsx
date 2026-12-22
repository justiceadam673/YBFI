"use client";

import { Mail, Phone } from "lucide-react";
import { StretchText } from "@/components/site/StretchText";
import { TransitionLink } from "@/components/site/PageTransition";
import { useSignedIn } from "@/hooks/useSignedIn";
import { menuGroups, privacyLink, supportLink, visionLink, WHATSAPP_GROUP } from "@/lib/navigation";

const Footer = ({ signedIn: known }: { signedIn?: boolean }) => {
  const signedIn = useSignedIn(known);

  return (
    <footer className={`overflow-hidden bg-ink text-white ${signedIn ? "pb-16 lg:pb-0" : ""}`}>
      <div className="mx-auto max-w-7xl px-5 pt-16 sm:px-8">
        <div className="grid gap-12 md:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div>
            <p className="max-w-xs text-lg leading-snug">
              Building believers through the Word of Faith and the release of the supernatural.
            </p>
            <TransitionLink
              href={visionLink.path}
              label={visionLink.name}
              className="mt-4 inline-block font-semibold text-flame underline underline-offset-4 hover:text-white"
            >
              Read our vision and values
            </TransitionLink>
            <TransitionLink
              href={supportLink.path}
              label={supportLink.name}
              className="mt-2 block w-fit font-semibold text-flame underline underline-offset-4 hover:text-white"
            >
              Give to support the work
            </TransitionLink>
            <address className="mt-6 space-y-2 not-italic text-white/80">
              <a href="mailto:justiceadam673@gmail.com" className="flex items-center gap-2 hover:text-flame">
                <Mail className="h-4 w-4 shrink-0" />
                justiceadam673@gmail.com
              </a>
              <a href="tel:+2347031847818" className="flex items-center gap-2 hover:text-flame">
                <Phone className="h-4 w-4 shrink-0" />
                +234 703 184 7818
              </a>
            </address>
            <a
              href={WHATSAPP_GROUP}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-block rounded-full bg-flame px-5 py-2.5 font-semibold text-flame-foreground"
            >
              Join our WhatsApp group
            </a>
          </div>

          {signedIn &&
            menuGroups.map((group) => (
              <nav key={group.title} aria-label={group.title} className="hidden md:block">
                <h2 className="text-base font-semibold text-flame">{group.title}</h2>
                <ul className="mt-3 space-y-2">
                  {group.links.map((link) => (
                    <li key={link.path}>
                      <TransitionLink href={link.path} label={link.name} className="text-white/85 hover:text-white">
                        {link.name}
                      </TransitionLink>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
        </div>

        <p className="mt-14 text-sm text-white/75">
          © {new Date().getFullYear()} Young Builders Foundation International
          <TransitionLink href={privacyLink.path} label="Privacy" className="ml-4 inline-block underline underline-offset-4 hover:text-white">
            {privacyLink.name}
          </TransitionLink>
        </p>
      </div>
      <div aria-hidden="true" className="-mb-[4vw] mt-6 text-center">
        <StretchText className="whitespace-nowrap text-[31vw] text-brand">YBFI</StretchText>
      </div>
    </footer>
  );
};

export default Footer;
