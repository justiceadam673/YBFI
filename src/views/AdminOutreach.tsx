"use client";

import { EmailTool } from "@/components/outreach/EmailTool";
import { OptOuts } from "@/components/outreach/OptOuts";
import { WhatsAppTool } from "@/components/outreach/WhatsAppTool";
import { AdminPage } from "@/components/site/AdminPage";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const TOOLS = [
  { key: "email", label: "Email", Tool: EmailTool },
  { key: "whatsapp", label: "WhatsApp", Tool: WhatsAppTool },
  { key: "opt-outs", label: "Opted out", Tool: OptOuts },
] as const;

const AdminOutreach = () => (
  <AdminPage title="Reach people" intro="Write once and send it to many people, by email or WhatsApp.">
    <Tabs defaultValue="email">
      <TabsList>
        {TOOLS.map(({ key, label }) => <TabsTrigger key={key} value={key}>{label}</TabsTrigger>)}
      </TabsList>
      {TOOLS.map(({ key, Tool }) => (
        // Stays in place while hidden, so switching never loses a message or stops a send.
        <TabsContent key={key} value={key} forceMount className="mt-8 data-[state=inactive]:hidden">
          <Tool />
        </TabsContent>
      ))}
    </Tabs>
  </AdminPage>
);

export default AdminOutreach;
