"use client";

import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import { PageHeading } from "@/components/site/PageHeading";
import { useSessionSync } from "@/hooks/useSignedIn";
import { WHO_CAN_SEE } from "@/lib/corner";

/** Describes what the site really does. When a feature starts keeping or sharing something new, change this too. */
const privacy: { title: string; points: string[] }[] = [
  {
    title: "What we keep",
    points: [
      "Your name, email and password. The password is scrambled, so nobody can read it.",
      "The details every member gives: your picture, full name, phone number, address, gender, and the day and month of your birthday. We use them to reach you and care for you.",
      "Your church and an emergency contact, if you add them. Please ask that person before you give us their number.",
      "Your short bio, if you add one to your profile.",
      "What you write or send on the site: prayer requests, testimonies, comments, reviews, birthday wishes, visions and dreams, questions, messages to us and gifts you tell us about.",
      "Your details for each programme you register for.",
      "Your progress in the Daily Walk and in Billionaire's Corner, including the reading, prayer and money you record there, and the messages our leaders send you in the Corner.",
    ],
  },
  {
    title: "Who can see it",
    points: [
      "Testimonies, comments and book reviews are public and show your name.",
      "Prayer requests and visions and dreams can be read by every signed-in member. If you hide your name on a prayer request, members don't see it.",
      "Other members may see your name and picture.",
      "On your birthday and for a week after, every signed-in member sees your name, picture and the day of your birthday, so the family can celebrate you. Birthday wishes can be read by every signed-in member.",
      "Our admins can see members' details, registrations, questions, messages and gifts.",
      `Billionaire's Corner is only open to members our leaders approve. ${WHO_CAN_SEE}`,
    ],
  },
  {
    title: "Services we use",
    points: [
      "Vercel runs this site, MongoDB stores its data and Google's Gmail sends our emails.",
      "GospelBuddy sends what you type to Google's Gemini AI to get an answer. Google may use it to improve its services, so please leave out anything private.",
      "We don't sell your details, and there are no adverts.",
    ],
  },
  {
    title: "On your device",
    points: [
      "One cookie keeps you signed in for up to 30 days.",
      "Your light or dark choice and your GospelBuddy chats stay in your own browser. On a shared phone, clear your chats when you finish.",
    ],
  },
  {
    title: "Your choices",
    points: [
      "You can change your details on your Profile page, and delete the prayer requests, testimonies, comments, reviews, birthday wishes, visions and dreams you wrote. You can also delete wishes written to you.",
      "Every email we send to many people has a link that stops them.",
      "You can delete your account on your Profile page. That removes your details, your posts, your registrations and everything you recorded. We keep our list of gifts, because it is our money record, and messages you sent us through the contact form.",
      "To see, correct or delete anything else we keep about you, write to us at the email address at the bottom of this page.",
    ],
  },
];

const terms = [
  "Use your real name and your own email address, and keep your password to yourself.",
  "Be kind. Don't post insults, lies, adverts or anything meant to hurt someone.",
  "Don't share another person's private story, number or photo unless they agreed.",
  "Admins may remove posts, and delete accounts that harm others.",
  "GospelBuddy is a computer program and can be wrong. Check what it says in your Bible, and see a doctor or another professional for health, legal or money matters.",
  "Books, recordings and pictures belong to the people who made them. Use them for your own growth and don't sell them.",
  "Gifts are given freely. If you sent one by mistake, write to us soon.",
];

const PrivacyTerms = ({ signedIn }: { signedIn: boolean }) => {
  useSessionSync(signedIn);
  return (
    <>
      <Navbar signedIn={signedIn} />
      <main className="min-h-svh">
        <PageHeading title="Privacy and terms" intro="What we keep about you, who can see it, and what we ask of you." className="bg-sky text-sky-foreground" />
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 md:py-20">
          <h2 className="text-4xl font-black tracking-tight md:text-5xl">Privacy</h2>
          <div className="mt-8 divide-y-2 divide-foreground border-y-2 border-foreground">
            {privacy.map((section) => (
              <section key={section.title} className="grid gap-4 py-8 md:grid-cols-[16rem_1fr] md:gap-10">
                <h3 className="text-2xl font-extrabold leading-tight">{section.title}</h3>
                <ul className="max-w-3xl list-outside list-disc space-y-3 pl-5 text-lg leading-relaxed">
                  {section.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          <h2 id="terms" className="mt-20 scroll-mt-24 text-4xl font-black tracking-tight md:text-5xl">
            Terms of use
          </h2>
          <p className="mt-4 max-w-3xl text-lg">By making an account you agree to these.</p>
          <ol className="mt-6 max-w-3xl list-outside list-decimal space-y-4 pl-6 text-lg leading-relaxed marker:font-bold">
            {terms.map((term) => (
              <li key={term}>{term}</li>
            ))}
          </ol>
          <p className="mt-14 text-muted-foreground">Last changed 24 December 2026</p>
        </div>
      </main>
      <Footer signedIn={signedIn} />
    </>
  );
};

export default PrivacyTerms;
