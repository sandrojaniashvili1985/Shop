import { prisma } from '../../lib/prisma';

export async function subscribe(email: string) {
  const { count } = await prisma.newsletterSubscriber.createMany({ data: [{ email }], skipDuplicates: true });
  return count > 0
    ? { created: true, message: 'Thanks for subscribing! Watch your inbox for exclusive deals.' }
    : { created: false, message: "You're already subscribed — thanks for being with us!" };
}
