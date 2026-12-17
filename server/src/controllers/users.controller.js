/**
 * HTTP-слой профиля пользователя.
 */
import * as authService from '../services/auth.service.js';
import * as reviewsService from '../services/reviews.service.js';

export async function updateProfile(req, res) {
  const user = await authService.updateProfile(req.user.id, req.body);
  res.status(200).json({ user });
}

export async function changePassword(req, res) {
  await authService.changePassword(req.user.id, req.body);
  res.status(204).end();
}

export async function myReviews(req, res) {
  const data = await reviewsService.listMyReviews(req.user.id);
  res.status(200).json(data);
}

export default { updateProfile, changePassword, myReviews };
