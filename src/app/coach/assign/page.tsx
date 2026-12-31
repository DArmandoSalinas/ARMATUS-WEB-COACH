import { AssignSeveral } from "@/components/coach/AssignSeveral";

type PageProps = {
  searchParams: Promise<{ ids?: string | string[] }>;
};

export default async function AssignSeveralRoute({ searchParams }: PageProps) {
  const { ids } = await searchParams;
  return <AssignSeveral ids={typeof ids === "string" ? ids : ""} />;
}
