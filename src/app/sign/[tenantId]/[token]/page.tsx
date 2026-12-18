import { ContractCustomerSignPage } from "@/components/contracts/ContractCustomerSignPage";

export default async function SignWithTenantPage({
  params,
}: {
  params: Promise<{ tenantId: string; token: string }>;
}) {
  const { tenantId, token } = await params;
  return <ContractCustomerSignPage token={token} tenantId={tenantId} />;
}