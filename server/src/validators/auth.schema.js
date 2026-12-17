/**
 * Схемы аутентификации и профиля (§9.4, §9.5).
 */
import { z } from 'zod';
import {
  MESSAGES,
  avatarUrlSchema,
  emailField,
  trimmedString,
} from './common.js';

export const loginField = trimmedString(3, 50, MESSAGES.login).refine(
  (value) => /^[A-Za-z0-9_-]+$/.test(value),
  MESSAGES.login,
);

export const passwordField = z.preprocess(
  (value) => (typeof value === 'string' ? value : value),
  z
    .string({ required_error: MESSAGES.password, invalid_type_error: MESSAGES.password })
    .min(8, MESSAGES.password)
    .max(64, MESSAGES.password),
);

export const registerSchema = z
  .object({
    login: loginField,
    email: emailField(),
    password: passwordField,
    passwordConfirm: z
      .string({ required_error: MESSAGES.passwordConfirm, invalid_type_error: MESSAGES.passwordConfirm })
      .min(1, MESSAGES.passwordConfirm),
  })
  .refine((data) => data.password === data.passwordConfirm, {
    path: ['passwordConfirm'],
    message: MESSAGES.passwordConfirm,
  });

export const loginRequestSchema = z.object({
  login: trimmedString(1, 100, 'Укажите логин или e-mail'),
  password: z
    .string({ required_error: 'Укажите пароль', invalid_type_error: 'Укажите пароль' })
    .min(1, 'Укажите пароль')
    .max(100, 'Укажите пароль'),
});

export const profileUpdateSchema = z.object({
  email: emailField().optional(),
  avatar: avatarUrlSchema,
});

export const passwordChangeSchema = z
  .object({
    currentPassword: z
      .string({ required_error: 'Укажите текущий пароль', invalid_type_error: 'Укажите текущий пароль' })
      .min(1, 'Укажите текущий пароль'),
    newPassword: passwordField,
    newPasswordConfirm: z
      .string({ required_error: MESSAGES.passwordConfirm, invalid_type_error: MESSAGES.passwordConfirm })
      .min(1, MESSAGES.passwordConfirm),
  })
  .refine((data) => data.newPassword === data.newPasswordConfirm, {
    path: ['newPasswordConfirm'],
    message: MESSAGES.passwordConfirm,
  });
