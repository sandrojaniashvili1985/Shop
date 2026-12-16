import type { ContactInput } from '@shop/shared';
import { prisma } from '../../lib/prisma';

export async function createContactMessage(input: ContactInput) {
  await prisma.contactMessage.create({ data: input });
  return { message: "Thanks for reaching out! We'll get back to you within 1–2 business days." };
}
