import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { rebuildWorkspaceProjection } from "../src/lib/projections/workspace-metrics";

async function main() {
  const demoUserId = "00000000-0000-4000-8000-000000000001";
  const user = await prisma.user.upsert({
    where: { id: demoUserId },
    update: {},
    create: {
      id: demoUserId,
      email: "ops.lead@ledgerops.example",
      fullName: "Operations Lead (Seed)",
      timezone: "Asia/Jakarta",
    },
  });

  const workspace = await prisma.workspace.upsert({
    where: { slug: "seed-studio" },
    update: {},
    create: {
      name: "Seed Operations Studio",
      slug: "seed-studio",
      planTier: "PRO",
      billingEmail: user.email,
      memberships: {
        create: { userId: user.id, role: "OWNER" },
      },
      subscription: {
        create: {
          planTier: "PRO",
          status: "active",
          seatLimit: 10,
          projectLimit: 25,
        },
      },
    },
  });

  const client = await prisma.client.create({
    data: {
      workspaceId: workspace.id,
      name: "Sample Industrial Logistics",
      contactEmail: "contact@sample-client.example",
      companyDomain: "sample-client.example",
      status: "ACTIVE",
      notes: "Development seed record.",
    },
  });

  const project = await prisma.project.create({
    data: {
      workspaceId: workspace.id,
      clientId: client.id,
      code: "PRJ-001",
      name: "Q1 Warehouse Portal Rollout",
      description: "Seed project for local development verification.",
      status: "ACTIVE",
      priority: "HIGH",
      budgetCents: 1850000,
      currency: "USD",
      ownerId: user.id,
      dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    },
  });

  await prisma.task.createMany({
    data: [
      {
        workspaceId: workspace.id,
        projectId: project.id,
        title: "Finalize database RLS policy review",
        status: "DONE",
        priority: "HIGH",
        assigneeId: user.id,
        completedAt: new Date(),
        position: 0,
      },
      {
        workspaceId: workspace.id,
        projectId: project.id,
        title: "Ship client invoice export CSV endpoint",
        status: "IN_PROGRESS",
        priority: "MEDIUM",
        assigneeId: user.id,
        position: 1,
      },
    ],
  });

  await rebuildWorkspaceProjection(workspace.id);
  console.log("Seed completed for workspace:", workspace.slug);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
