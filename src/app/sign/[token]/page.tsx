import { ContractCustomerSignPage } from "@/components/contracts/ContractCustomerSignPage";

export default async function SignPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <ContractCustomerSignPage token={token} />;
}