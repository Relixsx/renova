import { AdminWorkspace } from "../admin-workspace";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage({ searchParams }: {
  searchParams: Promise<{ order?: string | string[] }>;
}) {
  const { order } = await searchParams;
  return <AdminWorkspace section="orders" initialOrderNumber={typeof order === "string" ? order : undefined} />;
}
