import { PageFrame } from "@/components/site/PageFrame";
import { Rise } from "@/components/site/Rise";

const guides = [
  {
    device: "Android",
    colour: "bg-brand text-white",
    note: "Works in Chrome, Samsung Internet and Edge.",
    steps: ["Open this website in Chrome", "Tap the three dots at the top right", "Tap Install app or Add to Home screen", "Tap Install"],
  },
  {
    device: "iPhone and iPad",
    colour: "bg-flame text-flame-foreground",
    note: "Use Safari for this.",
    steps: ["Open this website in Safari", "Tap the Share button", "Scroll down and tap Add to Home Screen", "Tap Add at the top right"],
  },
  {
    device: "Computer",
    colour: "bg-ink text-white",
    note: "Works in Chrome, Edge and Brave.",
    steps: ["Open this website in Chrome or Edge", "Click the install icon in the address bar", "Click Install", "YBFI opens in its own window"],
  },
];

const questions = [
  { question: "Is it a real app?", answer: "It is this website, opened from its own icon in its own window. You don't need an app store." },
  { question: "How much space does it use?", answer: "Very little, because the content stays on the website." },
  { question: "Can I remove it?", answer: "Yes. Remove it the way you remove any other app." },
  { question: "Will it update?", answer: "Yes. You see the newest version whenever you open it." },
];

const InstallApp = () => (
  <PageFrame
    title="Install App"
    intro="Add YBFI to your home screen and open it like any other app."
    colour="bg-sky text-sky-foreground"
  >
    <ul className="grid gap-5 lg:grid-cols-3">
      {guides.map((guide, index) => (
        <Rise as="li" key={guide.device} index={index} className={`rounded-[2rem] p-6 sm:p-8 ${guide.colour}`}>
          <h2 className="text-3xl font-black leading-none tracking-tight">{guide.device}</h2>
          <ol className="mt-8 space-y-5">
            {guide.steps.map((step, number) => (
              <li key={step} className="flex items-start gap-4">
                <span aria-hidden="true" className="type-massive w-9 shrink-0 text-4xl">
                  {number + 1}
                </span>
                <span className="pt-1.5 text-lg font-semibold leading-snug">{step}</span>
              </li>
            ))}
          </ol>
          <p className="mt-8 text-sm">{guide.note}</p>
        </Rise>
      ))}
    </ul>

    <h2 className="mt-20 text-4xl font-black tracking-tight md:text-6xl">Good to know</h2>
    <dl className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2">
      {questions.map((item) => (
        <div key={item.question} className="border-t-2 border-foreground pt-5">
          <dt className="text-xl font-bold">{item.question}</dt>
          <dd className="mt-2 max-w-prose text-lg">{item.answer}</dd>
        </div>
      ))}
    </dl>
  </PageFrame>
);

export default InstallApp;
