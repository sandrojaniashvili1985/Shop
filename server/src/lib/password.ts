import bcrypt from 'bcryptjs';
import { isTest } from '../config/env';

const COST = isTest ? 4 : 10;

export const hashPassword = (password: string) => bcrypt.hash(password, COST);

export const verifyPassword = (password: string, hash: string) => bcrypt.compare(password, hash);
