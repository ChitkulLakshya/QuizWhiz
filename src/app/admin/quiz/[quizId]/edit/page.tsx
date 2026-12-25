import { redirect } from 'next/navigation';

export async function generateStaticParams() {
  return [{ quizId: 'demo' }];
}

export default async function Page({ params }: { params: Promise<{ quizId: string }> }) {
  const { quizId } = await params;
  redirect(`/host/create/?quizId=${encodeURIComponent(quizId)}`);
}
