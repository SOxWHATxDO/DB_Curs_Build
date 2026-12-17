/**
 * HTTP-слой метаданных.
 */
import * as metaService from '../services/meta.service.js';

export async function filters(req, res) {
  res.status(200).json(await metaService.getFilters());
}

export default { filters };
