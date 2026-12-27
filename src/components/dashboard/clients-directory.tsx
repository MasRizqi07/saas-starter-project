"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import {
  createClientAction,
  deleteClientAction,
  updateClientAction,
} from "@/actions/clients";
import { formatCurrencyCents } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select-field";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { StatePanel } from "@/components/ui/state-panel";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast-provider";

export interface ClientRow {
  id: string;
  name: string;
  contactEmail: string | null;
  companyDomain: string | null;
  status: "ACTIVE" | "ARCHIVED";
  notes: string | null;
  projectCount: number;
  totalBudgetCents: number;
}

interface ClientsDirectoryProps {
  clients: ClientRow[];
  canWrite: boolean;
  canDelete: boolean;
}

export function ClientsDirectory({
  clients,
  canWrite,
  canDelete,
}: ClientsDirectoryProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [isPending, startTransition] = useTransition();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "ARCHIVED">("ALL");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ClientRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClientRow | null>(null);

  const [name, setName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [companyDomain, setCompanyDomain] = useState("");
  const [status, setStatus] = useState<"ACTIVE" | "ARCHIVED">("ACTIVE");
  const [notes, setNotes] = useState("");

  const openCreate = () => {
    setEditing(null);
    setName("");
    setContactEmail("");
    setCompanyDomain("");
    setStatus("ACTIVE");
    setNotes("");
    setFormOpen(true);
  };

  const openEdit = (client: ClientRow) => {
    setEditing(client);
    setName(client.name);
    setContactEmail(client.contactEmail ?? "");
    setCompanyDomain(client.companyDomain ?? "");
    setStatus(client.status);
    setNotes(client.notes ?? "");
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = editing
        ? await updateClientAction(editing.id, {
            name,
            contactEmail,
            companyDomain,
            status,
            notes,
          })
        : await createClientAction({
            name,
            contactEmail,
            companyDomain,
            notes,
          });

      if (!res.ok) {
        notify({ title: "Client save failed", description: res.error, tone: "error" });
        return;
      }

      setFormOpen(false);
      router.refresh();
      notify({
        title: editing ? "Client updated" : "Client added",
        tone: "success",
      });
    });
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    startTransition(async () => {
      const res = await deleteClientAction(deleteTarget.id);
      if (!res.ok) {
        notify({ title: "Remove failed", description: res.error, tone: "error" });
        return;
      }
      setDeleteTarget(null);
      router.refresh();
      notify({ title: "Client removed", tone: "success" });
    });
  };

  const filtered = clients.filter((c) => {
    const matchesSearch =
      !search.trim() ||
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      (c.contactEmail?.toLowerCase().includes(search.toLowerCase()) ?? false) ||
      (c.companyDomain?.toLowerCase().includes(search.toLowerCase()) ?? false);
    const matchesStatus = statusFilter === "ALL" || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--accent-primary)]">
            Operations · {clients.length} accounts
          </p>
          <h1 className="page-title mt-1 font-semibold">Clients Directory</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Maintain client contacts, domains, and linked project scope totals.
          </p>
        </div>

        {canWrite && (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add client</span>
          </Button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-12">
        <div className="relative sm:col-span-8">
          <label htmlFor="client-search" className="sr-only">
            Search clients by name, email, or domain
          </label>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]"
            aria-hidden="true"
          />
          <Input
            id="client-search"
            placeholder="Search clients by name, email, or domain..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>

        <div className="sm:col-span-4">
          <label htmlFor="client-status-filter" className="sr-only">
            Filter client status
          </label>
          <Select
            id="client-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "ARCHIVED")}
          >
            <option value="ALL">All clients</option>
            <option value="ACTIVE">Active</option>
            <option value="ARCHIVED">Archived</option>
          </Select>
        </div>
      </div>

      {clients.length === 0 ? (
        <StatePanel
          variant="empty"
          title="No clients registered yet"
          description="Add your first client account so you can link projects, budgets, and delivery records."
          action={
            canWrite ? (
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add first client</span>
              </Button>
            ) : undefined
          }
        />
      ) : filtered.length === 0 ? (
        <StatePanel
          variant="filtered"
          title="No clients match your search"
          description="Adjust the search text or status filter to view other accounts."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setSearch("");
                setStatusFilter("ALL");
              }}
            >
              Reset filters
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-xs font-medium text-[var(--text-secondary)]">
                  <th className="px-5 py-3">Client</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Projects</th>
                  <th className="px-4 py-3 text-right">Scope Total</th>
                  {(canWrite || canDelete) && <th className="px-5 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {filtered.map((client) => (
                  <tr key={client.id} className="hover:bg-[var(--bg-subtle)]/50">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-[var(--text-primary)]">{client.name}</p>
                      {client.companyDomain && (
                        <p className="mt-0.5 font-mono-tabular text-xs text-[var(--text-secondary)]">
                          {client.companyDomain}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[var(--text-secondary)]">
                      {client.contactEmail || "No contact email"}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={client.status === "ACTIVE" ? "accent" : "neutral"}>
                        {client.status === "ACTIVE" ? "Active" : "Archived"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 font-mono-tabular text-xs">
                      {client.projectCount}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono-tabular text-xs font-medium">
                      {formatCurrencyCents(client.totalBudgetCents)}
                    </td>
                    {(canWrite || canDelete) && (
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          {canWrite && (
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Edit ${client.name}`}
                              onClick={() => openEdit(client)}
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          )}
                          {canDelete && (
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Remove ${client.name}`}
                              onClick={() => setDeleteTarget(client)}
                            >
                              <Trash2
                                className="h-4 w-4 text-[var(--status-danger)]"
                                aria-hidden="true"
                              />
                            </Button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? `Edit ${editing.name}` : "Add client"}</DialogTitle>
            <DialogDescription>
              Store client contact details for project scoping and reporting.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="cli-name" className="block text-sm font-medium">
                Client name
              </label>
              <Input
                id="cli-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Pacific Freight Co."
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="cli-email" className="block text-sm font-medium">
                  Contact email
                </label>
                <Input
                  id="cli-email"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="billing@client.com"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="cli-domain" className="block text-sm font-medium">
                  Company domain
                </label>
                <Input
                  id="cli-domain"
                  value={companyDomain}
                  onChange={(e) => setCompanyDomain(e.target.value)}
                  placeholder="client.com"
                />
              </div>
            </div>

            {editing && (
              <div className="space-y-1.5">
                <label htmlFor="cli-status" className="block text-sm font-medium">
                  Status
                </label>
                <Select
                  id="cli-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as "ACTIVE" | "ARCHIVED")}
                >
                  <option value="ACTIVE">Active</option>
                  <option value="ARCHIVED">Archived</option>
                </Select>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="cli-notes" className="block text-sm font-medium">
                Notes
              </label>
              <Textarea
                id="cli-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Billing cycle, stakeholders, or delivery notes..."
              />
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setFormOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={isPending}>
                {editing ? "Save changes" : "Add client"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove {deleteTarget?.name}?</DialogTitle>
            <DialogDescription>
              Linked projects will remain in your workspace as internal scopes.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" loading={isPending} onClick={handleDelete}>
              Remove client
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
