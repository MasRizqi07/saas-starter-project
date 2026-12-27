import { prisma } from "@/lib/prisma";
import { requireWorkspaceContext } from "@/lib/dal/auth";
import { canManageWorkspace, canWriteOperations } from "@/lib/dal/rbac";
import { ClientsDirectory } from "@/components/dashboard/clients-directory";

export const metadata = {
  title: "Clients",
};

export default async function ClientsPage() {
  const ctx = await requireWorkspaceContext("VIEWER");

  const clients = await prisma.client.findMany({
    where: { workspaceId: ctx.workspace.id },
    include: {
      projects: {
        select: { budgetCents: true },
      },
    },
    orderBy: { name: "asc" },
  });

  return (
    <ClientsDirectory
      clients={clients.map((c) => ({
        id: c.id,
        name: c.name,
        contactEmail: c.contactEmail,
        companyDomain: c.companyDomain,
        status: c.status,
        notes: c.notes,
        projectCount: c.projects.length,
        totalBudgetCents: c.projects.reduce((sum, p) => sum + p.budgetCents, 0),
      }))}
      canWrite={canWriteOperations(ctx.role)}
      canDelete={canManageWorkspace(ctx.role)}
    />
  );
}
