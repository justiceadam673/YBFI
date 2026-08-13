import { generateParticipantCode } from "@/lib/participantCode";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { format } from "date-fns";
import {
  Search, Loader2, IdCard, User, Mail, Phone, Calendar, Lock, Check, X, Send, Eye, ShieldCheck, Pencil, UserPlus, Library, Trash2, Bell,
} from "lucide-react";
import ParticipantTag, { ParticipantTagData } from "@/components/ParticipantTag";

interface ProgramOption {
  id: string;
  title: string;
  image_url: string | null;
  start_date: string;
  end_date: string;
  location: string | null;
}


interface ParticipantRecord {
  id: string;
  participant_code: string | null;
  name: string;
  email: string;
  phone: string;
  gender: string;
  denomination: string | null;
  special_request: string | null;
  photo_url: string | null;
  role: string | null;
  tag_status: string | null;
  tag_sent_at: string | null;
  tag_notified_at?: string | null;
  created_at: string;
  program_id: string;
  programs?: { title: string; image_url: string | null; start_date: string; end_date: string; location: string | null } | null;
}

const statusBadge = (status: string | null) =>
  status === "approved"
    ? "bg-emerald-600/15 text-emerald-600 border-emerald-600/30"
    : status === "rejected"
    ? "bg-destructive/15 text-destructive border-destructive/30"
    : "bg-amber-500/15 text-amber-600 border-amber-500/30";

const toTagData = (r: ParticipantRecord): ParticipantTagData => ({
  name: r.name,
  email: r.email,
  phone: r.phone,
  gender: r.gender,
  denomination: r.denomination,
  programTitle: r.programs?.title || "YBFI Program",
  programImageUrl: r.programs?.image_url,
  startDate: r.programs?.start_date,
  endDate: r.programs?.end_date,
  location: r.programs?.location,
  participantCode: r.participant_code || "—",
  photoUrl: r.photo_url,
  role: r.role,
  tagStatus: r.tag_status,
});

const SELECT = "*, programs(title, image_url, start_date, end_date, location)";

const AdminParticipants = () => {
  const navigate = useNavigate();
  const { user, isLoading: authLoading } = useAuth();
  const [password, setPassword] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [isVerified, setIsVerified] = useState(false);

  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<ParticipantRecord[]>([]);
  const [hasSearched, setHasSearched] = useState(false);

  const [pending, setPending] = useState<ParticipantRecord[]>([]);
  const [loadingPending, setLoadingPending] = useState(false);
  const [roleDrafts, setRoleDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewTag, setPreviewTag] = useState<ParticipantTagData | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ParticipantRecord | null>(null);
  const [editRecord, setEditRecord] = useState<ParticipantRecord | null>(null);
  const [editForm, setEditForm] = useState({
    name: "", email: "", phone: "", gender: "", denomination: "", special_request: "", role: "",
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Walk-in (offline) registration by admin
  const [programOptions, setProgramOptions] = useState<ProgramOption[]>([]);
  const [creating, setCreating] = useState(false);
  const emptyWalkIn = {
    program_id: "", name: "", email: "", phone: "", gender: "Male",
    denomination: "", role: "Participant", special_request: "",
  };
  const [walkIn, setWalkIn] = useState(emptyWalkIn);

  const fetchProgramOptions = async () => {
    const { data } = await supabase
      .from("programs")
      .select("id, title, image_url, start_date, end_date, location")
      .order("start_date", { ascending: false });
    setProgramOptions((data || []) as ProgramOption[]);
  };

  const createWalkIn = async () => {
    if (!walkIn.program_id || !walkIn.name.trim() || !walkIn.phone.trim()) {
      toast({ title: "Missing fields", description: "Program, name and phone are required.", variant: "destructive" });
      return;
    }
    
    setCreating(true);
    const participantCode = generateParticipantCode(walkIn.name, walkIn.gender);
    const payload = {
      program_id: walkIn.program_id,
      user_id: user!.id,
      name: walkIn.name.trim(),
      email: walkIn.email.trim() || `${participantCode.toLowerCase()}@walkin.ybfi`,
      phone: walkIn.phone.trim(),
      gender: walkIn.gender,
      denomination: walkIn.denomination.trim() || null,
      special_request: walkIn.special_request.trim() || null,
      role: walkIn.role.trim() || "Participant",
      participant_code: participantCode,
      tag_status: "approved",
    };
    const { data, error } = await supabase
      .from("program_registrations")
      .insert(payload as any)
      .select(SELECT)
      .single();
    if (error) {
      toast({ title: "Could not register", description: error.message, variant: "destructive" });
    } else {
      const record = data as unknown as ParticipantRecord;
      setPending((prev) => [record, ...prev]);
      setRoleDrafts((p) => ({ ...p, [record.id]: record.role || "Participant" }));
      setWalkIn(emptyWalkIn);
      toast({ title: "Registered", description: `Tag ${participantCode} generated.` });
      setPreviewTag(toTagData(record));
    }
    setCreating(false);
  };


  const openEdit = (r: ParticipantRecord) => {
    setEditRecord(r);
    setEditForm({
      name: r.name || "",
      email: r.email || "",
      phone: r.phone || "",
      gender: r.gender || "",
      denomination: r.denomination || "",
      special_request: r.special_request || "",
      role: r.role || "Participant",
    });
  };

  const saveEdit = async () => {
    if (!editRecord) return;
    if (!editForm.name.trim() || !editForm.email.trim() || !editForm.phone.trim()) {
      toast({ title: "Name, email and phone are required", variant: "destructive" });
      return;
    }
    setSavingEdit(true);
    const patch = {
      name: editForm.name.trim(),
      email: editForm.email.trim(),
      phone: editForm.phone.trim(),
      gender: editForm.gender.trim(),
      denomination: editForm.denomination.trim() || null,
      special_request: editForm.special_request.trim() || null,
      role: editForm.role.trim() || "Participant",
    };
    const { error } = await supabase.from("program_registrations").update(patch as any).eq("id", editRecord.id);
    if (error) {
      toast({ title: "Update failed", description: error.message, variant: "destructive" });
    } else {
      applyLocalUpdate(editRecord.id, patch as Partial<ParticipantRecord>);
      setRoleDrafts((p) => ({ ...p, [editRecord.id]: patch.role }));
      toast({ title: "Saved", description: "Registration details updated." });
      setEditRecord(null);
    }
    setSavingEdit(false);
  };


  useEffect(() => {
    if (!authLoading && !user) navigate("/auth");
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (isVerified) { fetchPending(); fetchProgramOptions(); }
  }, [isVerified]);


  const fetchPending = async () => {
    setLoadingPending(true);
    const { data, error } = await supabase
      .from("program_registrations")
      .select(SELECT)
      .order("created_at", { ascending: false });
    if (error) {
      toast({ title: "Could not load registrations", description: error.message, variant: "destructive" });
    } else {
      const records = (data || []) as unknown as ParticipantRecord[];
      setPending(records);
      setRoleDrafts(Object.fromEntries(records.map((r) => [r.id, r.role || "Participant"])));
    }
    setLoadingPending(false);
  };

  const verifyPassword = async () => {
    if (!password.trim()) {
      toast({ title: "Please enter the admin password", variant: "destructive" });
      return;
    }
    setVerifying(true);
    try {
      const { data, error } = await supabase.functions.invoke("verify-admin-password", {
        body: { password, action: "admin_users" },
      });
      if (error || !data?.valid) {
        toast({ title: "Invalid password", variant: "destructive" });
      } else {
        setIsVerified(true);
      }
    } catch {
      toast({ title: "Verification failed", variant: "destructive" });
    } finally {
      setVerifying(false);
    }
  };

  const handleSearch = async () => {
    const term = query.trim();
    if (!term) {
      toast({ title: "Enter a participant code or name to search", variant: "destructive" });
      return;
    }
    setSearching(true);
    setHasSearched(true);
    try {
      const { data, error } = await supabase
        .from("program_registrations")
        .select(SELECT)
        .or(`participant_code.ilike.%${term}%,name.ilike.%${term}%`)
        .order("created_at", { ascending: false });
      if (error) throw error;
      setResults((data || []) as unknown as ParticipantRecord[]);
    } catch (err: any) {
      toast({ title: "Search failed", description: err.message, variant: "destructive" });
    } finally {
      setSearching(false);
    }
  };

  const rejectRegistration = async (r: ParticipantRecord) => {
    setBusyId(r.id);
    const { error } = await supabase.from("program_registrations").delete().eq("id", r.id);
    if (error) {
      toast({ title: "Reject failed", description: error.message, variant: "destructive" });
    } else {
      setPending((prev) => prev.filter((x) => x.id !== r.id));
      setResults((prev) => prev.filter((x) => x.id !== r.id));
      toast({ title: "Rejected", description: "The registration has been removed." });
    }
    setBusyId(null);
  };

  const deleteRegistration = async (r: ParticipantRecord) => {
    setBusyId(r.id);
    // Inform the participant before removing their registration & tag
    if (r.email && !r.email.endsWith("@walkin.ybfi")) {
      try {
        await supabase.functions.invoke("send-notification", {
          body: {
            type: "admin_action",
            to: r.email,
            data: {
              userName: r.name,
              actionType: "Registration & tag deleted",
              actionDetails: `Your registration for ${r.programs?.title || "a YBFI program"} (tag ${r.participant_code || "—"}) has been removed by an admin. Your tag is no longer available. You are welcome to register again on the platform.`,
              performedBy: "YBFI Admin",
            },
          },
        });
      } catch (err) {
        console.error("Notification failed", err);
      }
    }
    const { error } = await supabase.from("program_registrations").delete().eq("id", r.id);
    if (error) {
      toast({ title: "Delete failed", description: error.message, variant: "destructive" });
    } else {
      setPending((prev) => prev.filter((x) => x.id !== r.id));
      setResults((prev) => prev.filter((x) => x.id !== r.id));
      toast({ title: "Deleted", description: "Registration removed and the participant was notified." });
    }
    setBusyId(null);
    setDeleteTarget(null);
  };

  const applyLocalUpdate = (id: string, patch: Partial<ParticipantRecord>) => {
    setPending((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    setResults((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const updateRegistration = async (r: ParticipantRecord, patch: Partial<ParticipantRecord>) => {
    setBusyId(r.id);
    const { error } = await supabase.from("program_registrations").update(patch as any).eq("id", r.id);
    if (error) {
      toast({ title: "Update failed", description: error.message, variant: "destructive" });
    } else {
      applyLocalUpdate(r.id, patch);
      toast({ title: "Saved", description: "Registration updated." });
    }
    setBusyId(null);
  };

  const notifyParticipant = async (r: ParticipantRecord) => {
    setBusyId(r.id);
    const notifiedAt = new Date().toISOString();
    const { error } = await supabase
      .from("program_registrations")
      .update({ tag_notified_at: notifiedAt, tag_notice_seen_at: null } as any)
      .eq("id", r.id);
    if (error) {
      toast({ title: "Could not notify", description: error.message, variant: "destructive" });
    } else {
      applyLocalUpdate(r.id, { tag_notified_at: notifiedAt } as Partial<ParticipantRecord>);
      toast({ title: "Participant notified", description: `${r.name} will see their tag on their next visit.` });
    }
    setBusyId(null);
  };

  const sendTagEmail = async (r: ParticipantRecord) => {
    const email = (r.email || "").trim();
    if (!email || email.endsWith("@walkin.ybfi") || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast({
        title: "No valid email",
        description: "This participant has no real email address. Add one with Edit details first.",
        variant: "destructive",
      });
      return;
    }
    setBusyId(r.id);
    try {
      const { data, error } = await supabase.functions.invoke("send-participant-tag", {
        body: {
          to: email,
          name: r.name,
          email,
          phone: r.phone,
          gender: r.gender,
          role: r.role || "Participant",
          participantCode: r.participant_code || "—",
          programTitle: r.programs?.title || "YBFI Program",
          programImageUrl: r.programs?.image_url,
          photoUrl: r.photo_url,
          startDate: r.programs?.start_date,
          endDate: r.programs?.end_date,
          location: r.programs?.location,
        },
      });
      if (error) {
        const details = (error as any)?.context?.text ? await (error as any).context.text() : error.message;
        throw new Error(details || error.message);
      }
      if (data && (data as any).error) throw new Error((data as any).error);
      const sentAt = new Date().toISOString();
      await supabase.from("program_registrations").update({ tag_sent_at: sentAt } as any).eq("id", r.id);
      applyLocalUpdate(r.id, { tag_sent_at: sentAt });
      toast({ title: "Tag sent", description: `Emailed to ${email}` });
    } catch (err: any) {
      toast({ title: "Could not send tag", description: err.message, variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  const renderRow = (r: ParticipantRecord) => (
    <Card key={r.id} className="overflow-hidden">
      <CardContent className="flex flex-col gap-4 p-5 sm:flex-row">
        <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted">
          {r.photo_url ? (
            <img src={r.photo_url} alt={r.name} className="h-full w-full object-cover" />
          ) : (
            <User className="h-10 w-10 text-muted-foreground" />
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <IdCard className="h-4 w-4 shrink-0 text-primary" />
            <Badge variant="secondary" className="font-mono">{r.participant_code || "—"}</Badge>
            <Badge className={statusBadge(r.tag_status)}>
              {r.tag_status === "approved" ? "Approved" : r.tag_status === "rejected" ? "Rejected" : "Pending"}
            </Badge>
            <Badge variant="outline">{r.role || "Participant"}</Badge>
          </div>
          <h3 className="truncate font-serif text-lg font-semibold">{r.name}</h3>
          {r.programs?.title && <p className="truncate text-sm text-muted-foreground">{r.programs.title}</p>}
          <div className="space-y-1 text-xs text-muted-foreground">
            <p className="flex items-center gap-1.5"><Mail className="h-3 w-3" /> <span className="truncate">{r.email}</span></p>
            <p className="flex items-center gap-1.5"><Phone className="h-3 w-3" /> {r.phone}</p>
            <p className="flex items-center gap-1.5"><Calendar className="h-3 w-3" /> {format(new Date(r.created_at), "MMM d, yyyy")}</p>
            {r.tag_notified_at && (
              <p className="flex items-center gap-1.5 text-primary"><Bell className="h-3 w-3" /> Notified {format(new Date(r.tag_notified_at), "MMM d, yyyy")}</p>
            )}
            {r.tag_sent_at && (
              <p className="flex items-center gap-1.5 text-emerald-600"><Send className="h-3 w-3" /> Tag emailed {format(new Date(r.tag_sent_at), "MMM d, yyyy")}</p>
            )}
          </div>

          {/* Role editing */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Input
              className="h-9 w-52"
              value={roleDrafts[r.id] ?? r.role ?? "Participant"}
              onChange={(e) => setRoleDrafts((p) => ({ ...p, [r.id]: e.target.value }))}
              placeholder="Role"
            />
            <Button size="sm" variant="outline" disabled={busyId === r.id}
              onClick={() => updateRegistration(r, { role: (roleDrafts[r.id] || "Participant").trim() || "Participant" })}>
              Save role
            </Button>
            <Button size="sm" variant="ghost" disabled={busyId === r.id}
              onClick={() => { setRoleDrafts((p) => ({ ...p, [r.id]: "Participant" })); updateRegistration(r, { role: "Participant" }); }}>
              Set to Participant
            </Button>
          </div>

          {/* Approval actions */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {(r.tag_status || "pending") === "pending" ? (
              <>
                <Button size="sm" disabled={busyId === r.id} onClick={() => updateRegistration(r, { tag_status: "approved" })}>
                  <Check className="mr-1 h-4 w-4" /> Approve
                </Button>
                <Button size="sm" variant="destructive" disabled={busyId === r.id} onClick={() => rejectRegistration(r)}>
                  <X className="mr-1 h-4 w-4" /> Reject
                </Button>
              </>
            ) : (
              <span className="text-xs font-medium text-muted-foreground">
                {r.tag_status === "approved" ? "Approved — decision locked" : "Rejected — decision locked"}
              </span>
            )}

            <Button size="sm" variant="outline" onClick={() => openEdit(r)}>
              <Pencil className="mr-1 h-4 w-4" /> Edit details
            </Button>
            <Button size="sm" variant="outline" onClick={() => setPreviewTag(toTagData(r))}>
              <Eye className="mr-1 h-4 w-4" /> View tag
            </Button>
            <Button size="sm" variant="secondary" disabled={busyId === r.id} onClick={() => sendTagEmail(r)}>
              {busyId === r.id ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Send className="mr-1 h-4 w-4" />}
              Email tag
            </Button>
            <Button
              size="sm"
              variant="default"
              disabled={busyId === r.id || r.tag_status !== "approved"}
              title={r.tag_status !== "approved" ? "Approve the tag first" : "Show the tag to the participant on their next visit"}
              onClick={() => notifyParticipant(r)}
            >
              {busyId === r.id ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Bell className="mr-1 h-4 w-4" />}
              Notify
            </Button>
            {r.tag_status === "approved" && (
              <Button size="sm" variant="destructive" disabled={busyId === r.id} onClick={() => setDeleteTarget(r)}>
                <Trash2 className="mr-1 h-4 w-4" /> Delete
              </Button>
            )}

          </div>
        </div>
      </CardContent>
    </Card>
  );

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="container mx-auto max-w-4xl flex-1 px-4 py-10">
        <div className="mb-8 text-center">
          <h1 className="font-serif text-3xl font-bold text-foreground">Participants & Tag Approvals</h1>
          <p className="mt-2 text-muted-foreground">
            Approve registrations, correct roles, preview tags, and email tags to participants.
          </p>
        </div>

        {!isVerified ? (
          <Card className="mx-auto max-w-md">
            <CardHeader className="text-center">
              <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                <Lock className="h-6 w-6 text-primary" />
              </div>
              <CardTitle>Admin Access</CardTitle>
              <CardDescription>Enter the admin password to continue.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Input
                type="password"
                placeholder="Admin password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && verifyPassword()}
              />
              <Button className="w-full" onClick={verifyPassword} disabled={verifying}>
                {verifying ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Unlock
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Tabs defaultValue="approvals">
            <TabsList className="mx-auto mb-8 grid w-full max-w-2xl grid-cols-2 gap-1 sm:grid-cols-4">
              <TabsTrigger value="approvals" className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4" /> Approvals
              </TabsTrigger>
              <TabsTrigger value="walkin" className="flex items-center gap-2">
                <UserPlus className="h-4 w-4" /> Walk-in
              </TabsTrigger>
              <TabsTrigger value="catalog" className="flex items-center gap-2">
                <Library className="h-4 w-4" /> Catalog
              </TabsTrigger>
              <TabsTrigger value="search" className="flex items-center gap-2">
                <Search className="h-4 w-4" /> Lookup
              </TabsTrigger>
            </TabsList>

            <TabsContent value="walkin">
              <Card className="mx-auto max-w-xl">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><UserPlus className="h-5 w-5 text-primary" /> Register a walk-in participant</CardTitle>
                  <CardDescription>
                    For people without an account on the platform. Their tag is generated and approved instantly.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-1.5">
                    <Label>Program *</Label>
                    <Select value={walkIn.program_id} onValueChange={(v) => setWalkIn((p) => ({ ...p, program_id: v }))}>
                      <SelectTrigger><SelectValue placeholder="Select a live program" /></SelectTrigger>
                      <SelectContent className="bg-background">
                        {programOptions.map((p) => (
                          <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Full Name *</Label>
                    <Input value={walkIn.name} onChange={(e) => setWalkIn((p) => ({ ...p, name: e.target.value }))} placeholder="Participant's full name" />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Phone *</Label>
                      <Input value={walkIn.phone} onChange={(e) => setWalkIn((p) => ({ ...p, phone: e.target.value }))} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Email (optional)</Label>
                      <Input type="email" value={walkIn.email} onChange={(e) => setWalkIn((p) => ({ ...p, email: e.target.value }))} placeholder="Leave blank if none" />
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Gender</Label>
                      <Select value={walkIn.gender} onValueChange={(v) => setWalkIn((p) => ({ ...p, gender: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent className="bg-background">
                          <SelectItem value="Male">Male</SelectItem>
                          <SelectItem value="Female">Female</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Denomination</Label>
                      <Input value={walkIn.denomination} onChange={(e) => setWalkIn((p) => ({ ...p, denomination: e.target.value }))} />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Role</Label>
                    <Input value={walkIn.role} onChange={(e) => setWalkIn((p) => ({ ...p, role: e.target.value }))} placeholder="Participant, Usher, Media..." />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Notes</Label>
                    <Textarea rows={2} value={walkIn.special_request} onChange={(e) => setWalkIn((p) => ({ ...p, special_request: e.target.value }))} />
                  </div>
                  <Button className="w-full" onClick={createWalkIn} disabled={creating}>
                    {creating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <IdCard className="mr-2 h-4 w-4" />}
                    Register & generate tag
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="catalog" className="space-y-5">
              {loadingPending ? (
                <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
              ) : (
                (() => {
                  const approved = pending.filter((r) => r.tag_status === "approved");
                  return approved.length === 0 ? (
                    <p className="text-center text-muted-foreground">No approved tags yet.</p>
                  ) : (
                    <>
                      <div className="flex items-center justify-between">
                        <p className="text-sm text-muted-foreground">{approved.length} approved tag{approved.length === 1 ? "" : "s"} in the catalog</p>
                        <Button variant="outline" size="sm" onClick={fetchPending}>Refresh</Button>
                      </div>
                      {approved.map(renderRow)}
                    </>
                  );
                })()
              )}
            </TabsContent>


            <TabsContent value="approvals" className="space-y-5">
              {loadingPending ? (
                <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
              ) : pending.length === 0 ? (
                <p className="text-center text-muted-foreground">No registrations yet.</p>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-muted-foreground">
                      {pending.filter((r) => (r.tag_status || "pending") === "pending").length} awaiting approval · {pending.length} total
                    </p>
                    <Button variant="outline" size="sm" onClick={fetchPending}>Refresh</Button>
                  </div>
                  {pending.map(renderRow)}
                </>
              )}
            </TabsContent>

            <TabsContent value="search">
              <div className="mx-auto mb-8 flex max-w-xl gap-2">
                <Input
                  placeholder="Search by unique code or name..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                />
                <Button onClick={handleSearch} disabled={searching}>
                  {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                  <span className="ml-1 hidden sm:inline">Search</span>
                </Button>
              </div>
              {hasSearched && !searching && results.length === 0 && (
                <p className="text-center text-muted-foreground">No participants found.</p>
              )}
              <div className="space-y-5">{results.map(renderRow)}</div>
            </TabsContent>
          </Tabs>
        )}
      </main>

      <Dialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete registration?</DialogTitle>
            <DialogDescription>
              {deleteTarget
                ? `${deleteTarget.name}'s registration and tag (${deleteTarget.participant_code || "—"}) will be permanently removed from the lookup and from their My Tags page. They will be notified by email and can register again.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={!!deleteTarget && busyId === deleteTarget.id}
              onClick={() => deleteTarget && deleteRegistration(deleteTarget)}
            >
              {deleteTarget && busyId === deleteTarget.id ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Trash2 className="mr-1 h-4 w-4" />}
              Delete & notify
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!previewTag} onOpenChange={(open) => { if (!open) setPreviewTag(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Participant Tag</DialogTitle>
            <DialogDescription>Preview and download this participant's tag.</DialogDescription>
          </DialogHeader>
          {previewTag && <ParticipantTag data={previewTag} allowUpload={false} allowDownload />}
        </DialogContent>
      </Dialog>

      <Dialog open={!!editRecord} onOpenChange={(open) => { if (!open) setEditRecord(null); }}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Registration</DialogTitle>
            <DialogDescription>Update this participant's details. Changes reflect on their tag.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Full Name *</Label>
              <Input value={editForm.name} onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Email *</Label>
                <Input type="email" value={editForm.email} onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Phone *</Label>
                <Input value={editForm.phone} onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))} />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Gender</Label>
                <Input value={editForm.gender} onChange={(e) => setEditForm((p) => ({ ...p, gender: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Denomination</Label>
                <Input value={editForm.denomination} onChange={(e) => setEditForm((p) => ({ ...p, denomination: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <Input value={editForm.role} onChange={(e) => setEditForm((p) => ({ ...p, role: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Special Request / Notes</Label>
              <Textarea rows={3} value={editForm.special_request} onChange={(e) => setEditForm((p) => ({ ...p, special_request: e.target.value }))} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setEditRecord(null)}>Cancel</Button>
              <Button onClick={saveEdit} disabled={savingEdit}>
                {savingEdit ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Save changes
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Footer />
    </div>
  );
};

export default AdminParticipants;
