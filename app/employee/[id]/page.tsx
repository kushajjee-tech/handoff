import { EmployeeFlow } from "@/components/EmployeeFlow";

export default async function EmployeePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EmployeeFlow key={id} routeId={id} />;
}
