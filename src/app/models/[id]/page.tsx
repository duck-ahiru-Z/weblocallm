import { models } from "../../../models";
import Screen from "../../../screen";
export function generateStaticParams() {
  return models.map(({ id }) => ({ id }));
}
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <Screen page="models" id={(await params).id} />;
}
