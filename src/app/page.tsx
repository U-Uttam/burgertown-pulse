import { DashboardClient } from "@/components/DashboardClient";
import { getServerSession } from "@/lib/auth";
import { getAnalytics, getFilterOptions } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getServerSession();
  let initialData = null;

  if (session) {
    const options = getFilterOptions();
    initialData = getAnalytics({
      startDate: options.minDate,
      endDate: options.maxDate,
      outlets: [],
      groups: [],
      orderTypes: [],
      settlements: [],
      granularity: "monthly",
    });
  }

  return (
    <DashboardClient
      initialUser={
        session
          ? { email: session.email, name: session.name, role: session.role }
          : null
      }
      initialData={initialData}
    />
  );
}
