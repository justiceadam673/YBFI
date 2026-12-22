"use client";

import { type FormEvent, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { PageFrame } from "@/components/site/PageFrame";
import { Rise } from "@/components/site/Rise";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { useSessionSync } from "@/hooks/useSignedIn";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { cn } from "@/lib/utils";

const ACCOUNT = { number: "2081618048", name: "Atighir Precious Doofan", bank: "Kuda Microfinance Bank" };
const AMOUNTS = [1000, 5000, 10_000, 50_000];
const METHODS = [
  { value: ACCOUNT.bank, label: "Bank app" },
  { value: "ussd", label: "USSD code" },
];
const USSD_STEPS = [
  "Dial your bank's USSD code",
  "Choose Transfer",
  "Enter the account number above",
  "Enter the amount",
  "Confirm with your PIN",
];

const copy = async (text: string, what: string) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied.`);
  } catch {
    toast.error("Your browser did not allow copying.");
  }
};

const GiftPage = ({ signedIn }: { signedIn: boolean }) => {
  const { user, profile } = useAuth();
  const [values, setValues] = useState({
    name: profile?.display_name ?? "",
    email: user?.email ?? "",
    phone: profile?.phone ?? "",
    amount: "",
  });
  const [method, setMethod] = useState(METHODS[0].value);

  const record = useMutation({
    mutationFn: () =>
      unwrap(
        api.post("donations", {
          donor_name: values.name.trim(),
          donor_email: values.email.trim(),
          donor_phone: values.phone.trim(),
          amount: Number(values.amount),
          payment_method: method,
        })
      ),
    onSuccess: () => {
      toast.success("Thank you. We have a record of your gift.");
      setValues((current) => ({ ...current, amount: "" }));
    },
    onError: (error) => toast.error(error.message),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    record.mutate();
  };

  const field = (key: keyof typeof values, label: string, extra: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-2">
      <Label htmlFor={`gift-${key}`}>{label}</Label>
      <Input
        id={`gift-${key}`}
        required
        value={values[key]}
        onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))}
        {...extra}
      />
    </div>
  );

  return (
    <PageFrame
      signedIn={signedIn}
      title="Support"
      intro="Your giving helps us spread the gospel and change lives."
      colour="bg-flame text-flame-foreground"
      className="grid items-start gap-6 lg:grid-cols-2"
    >
      <Rise className="rounded-[2rem] bg-brand p-6 text-white sm:p-10">
        <h2 className="text-3xl font-extrabold">1. Send your gift</h2>
        <p className="mt-8">Account number</p>
        <p className="type-massive text-[clamp(2.25rem,9vw,4.5rem)] tabular-nums">{ACCOUNT.number}</p>
        <Button className="mt-4 bg-flame text-flame-foreground hover:bg-flame/85" onClick={() => copy(ACCOUNT.number, "Account number")}>
          <Copy /> Copy the number
        </Button>
        <dl className="mt-8 grid gap-5 sm:grid-cols-2">
          <div>
            <dt>Account name</dt>
            <dd className="text-xl font-bold leading-snug">{ACCOUNT.name}</dd>
          </div>
          <div>
            <dt>Bank</dt>
            <dd className="text-xl font-bold leading-snug">{ACCOUNT.bank}</dd>
          </div>
        </dl>
        <h3 className="mt-10 text-xl font-bold">No internet? Use USSD</h3>
        <ol className="mt-3 list-inside list-decimal space-y-1.5">
          {USSD_STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </Rise>

      <Rise index={1} className="rounded-[2rem] bg-card p-6 sm:p-10">
        <h2 className="text-3xl font-extrabold">2. Tell us you sent it</h2>
        <form onSubmit={submit} className="mt-8 space-y-5">
          <div>
            {field("amount", "Amount in naira", {
              type: "number",
              min: 100,
              inputMode: "numeric",
              className: "h-16 text-3xl font-extrabold tabular-nums md:text-3xl",
            })}
            <div className="mt-3 flex flex-wrap gap-2">
              {AMOUNTS.map((amount) => (
                <Button
                  key={amount}
                  type="button"
                  variant={values.amount === String(amount) ? "default" : "secondary"}
                  aria-pressed={values.amount === String(amount)}
                  onClick={() => setValues((current) => ({ ...current, amount: String(amount) }))}
                >
                  ₦{amount.toLocaleString("en-NG")}
                </Button>
              ))}
            </div>
          </div>
          {field("name", "Full name", { autoComplete: "name" })}
          <div className="grid gap-4 sm:grid-cols-2">
            {field("phone", "Phone", { type: "tel", autoComplete: "tel" })}
            {field("email", "Email", { type: "email", autoComplete: "email" })}
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">How did you send it?</legend>
            <div className="grid grid-cols-2 gap-2">
              {METHODS.map((option) => (
                <label
                  key={option.value}
                  className={cn(
                    "cursor-pointer rounded-2xl p-4 text-center font-semibold transition-colors duration-300 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2",
                    method === option.value ? "bg-brand text-white" : "bg-secondary hover:bg-sky hover:text-sky-foreground"
                  )}
                >
                  <input
                    type="radio"
                    name="gift-method"
                    className="sr-only"
                    checked={method === option.value}
                    onChange={() => setMethod(option.value)}
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>
          <Button type="submit" size="lg" className="w-full" disabled={record.isPending}>
            {record.isPending ? "Saving..." : "I have sent it"}
          </Button>
        </form>
        <p className="mt-5 text-sm text-muted-foreground">Paying by card is not available yet.</p>
      </Rise>
    </PageFrame>
  );
};

/** Starts again once the account has loaded, so that its details fill the form. */
const Partner = ({ signedIn }: { signedIn: boolean }) => {
  useSessionSync(signedIn);
  const { user } = useAuth();
  return <GiftPage key={user?.id ?? "visitor"} signedIn={signedIn} />;
};

export default Partner;
