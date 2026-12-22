"use client";

import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { StretchText } from "@/components/site/StretchText";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";

const EMPTY = { name: "", email: "", message: "" };

export const ContactSection = () => {
  const [form, setForm] = useState(EMPTY);
  const [sending, setSending] = useState(false);
  const [whatsappUrl, setWhatsappUrl] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSending(true);
    const { error } = await api.post("contact_submissions", form);
    setSending(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    const text = encodeURIComponent(`Name: ${form.name}\nEmail: ${form.email}\n\n${form.message}`);
    setWhatsappUrl(`https://wa.me/2347031847818?text=${text}`);
    setForm(EMPTY);
  };

  return (
    <section id="contact" className="overflow-hidden bg-sky py-20 text-sky-foreground md:py-28">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 sm:px-8 lg:grid-cols-2 lg:gap-16">
        <div>
          <h2>
            <StretchText className="text-[clamp(3.2rem,8vw,7.5rem)]">Talk to us</StretchText>
          </h2>
          <p className="mt-6 max-w-md text-lg">Ask a question, or tell us how you would like to get involved.</p>
        </div>

        {whatsappUrl ? (
          <div className="self-center" role="status">
            <p className="text-2xl font-bold">Thank you. We have your message.</p>
            <p className="mt-2 text-lg">For a quicker reply, send it on WhatsApp too.</p>
            <Button asChild size="lg" className="mt-6">
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                Send on WhatsApp
              </a>
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5 [&_input]:bg-white [&_input]:text-sky-foreground [&_textarea]:bg-white [&_textarea]:text-sky-foreground">
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="contact-name">Your name</Label>
                <Input
                  id="contact-name"
                  autoComplete="name"
                  required
                  maxLength={200}
                  className="h-12"
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="contact-email">Your email</Label>
                <Input
                  id="contact-email"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={200}
                  className="h-12"
                  value={form.email}
                  onChange={(event) => setForm({ ...form, email: event.target.value })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="contact-message">Your message</Label>
              <Textarea
                id="contact-message"
                required
                rows={5}
                maxLength={5000}
                value={form.message}
                onChange={(event) => setForm({ ...form, message: event.target.value })}
              />
            </div>
            <Button type="submit" size="lg" disabled={sending} className="w-full bg-brand text-white sm:w-auto">
              {sending ? "Sending..." : "Send message"}
            </Button>
          </form>
        )}
      </div>
    </section>
  );
};
