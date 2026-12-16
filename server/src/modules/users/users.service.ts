import type { SavedAddressInput, UpdateProfileInput } from '@shop/shared';
import { notFound } from '../../lib/errors';
import { toAddress, toUser } from '../../lib/mappers';
import { prisma, type Tx } from '../../lib/prisma';

export async function updateProfile(userId: string, input: UpdateProfileInput) {
  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      firstName: input.firstName,
      lastName: input.lastName,
      ...(input.phone !== undefined && { phone: input.phone || null }),
    },
  });
  return toUser(user);
}

async function listAddressesTx(db: Tx | typeof prisma, userId: string) {
  const addresses = await db.address.findMany({
    where: { userId },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }, { id: 'asc' }],
  });
  return addresses.map(toAddress);
}

export const listAddresses = (userId: string) => listAddressesTx(prisma, userId);

function addressData(input: SavedAddressInput) {
  return {
    label: input.label || null,
    fullName: input.fullName,
    phone: input.phone,
    line1: input.line1,
    line2: input.line2 || null,
    city: input.city,
    state: input.state,
    postalCode: input.postalCode,
    country: input.country,
  };
}

export async function createAddress(userId: string, input: SavedAddressInput) {
  return prisma.$transaction(async (tx) => {
    const count = await tx.address.count({ where: { userId } });
    const isDefault = count === 0 || input.isDefault === true;
    if (isDefault) await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
    const address = await tx.address.create({ data: { ...addressData(input), userId, isDefault } });
    return toAddress(address);
  });
}

export async function updateAddress(userId: string, id: string, input: SavedAddressInput) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.address.findFirst({ where: { id, userId } });
    if (!existing) throw notFound('Address not found');
    if (input.isDefault) await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
    const address = await tx.address.update({
      where: { id },
      data: { ...addressData(input), isDefault: input.isDefault ? true : existing.isDefault },
    });
    return toAddress(address);
  });
}

export async function deleteAddress(userId: string, id: string) {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.address.findFirst({ where: { id, userId } });
    if (!existing) throw notFound('Address not found');
    await tx.address.delete({ where: { id } });
    if (existing.isDefault) {
      const next = await tx.address.findFirst({ where: { userId }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] });
      if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
    }
  });
}

export async function setDefaultAddress(userId: string, id: string) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.address.findFirst({ where: { id, userId } });
    if (!existing) throw notFound('Address not found');
    await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
    await tx.address.update({ where: { id }, data: { isDefault: true } });
    return listAddressesTx(tx, userId);
  });
}
