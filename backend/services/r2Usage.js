import ResourceUsage from '../models/resourceUsage.model.js';
import AppError from '../utils/appError.js';

export const currentR2Month = () => new Date().toISOString().slice(0, 7);
export const r2ReadBudget = () => Number(process.env.R2_MONTHLY_READ_BUDGET || 9_000_000);
export const r2WriteBudget = () => Number(process.env.R2_MONTHLY_WRITE_BUDGET || 900_000);
export const r2StorageBudget = () => Number(process.env.R2_STORAGE_BUDGET_BYTES || 8 * 1024 ** 3);

export async function reserveR2Operation(type) {
  const month = currentR2Month();
  const field = type === 'read' ? 'reads' : 'writes';
  const budget = type === 'read' ? r2ReadBudget() : r2WriteBudget();
  let usage;
  try {
    usage = await ResourceUsage.findOneAndUpdate(
      { month, [field]: { $lt: budget } },
      { $inc: { [field]: 1 }, $setOnInsert: { month } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    );
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError('Resource storage is paused to stay below its monthly R2 request safety limit.', 429);
    }
    throw error;
  }
  if (!usage || usage[field] > budget) {
    throw new AppError('Resource storage is paused to stay below its monthly R2 request safety limit.', 429);
  }
  return usage;
}
