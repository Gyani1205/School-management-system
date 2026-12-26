import { AppError } from '../utils/errors.js';

/** Parses req[source] and exposes the clean result on req.valid. */
export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    const summary = details.map((d) => (d.field ? `${d.field}: ${d.message}` : d.message)).join('; ');
    return next(new AppError(400, summary, details));
  }
  req.valid = { ...req.valid, ...result.data };
  next();
};
