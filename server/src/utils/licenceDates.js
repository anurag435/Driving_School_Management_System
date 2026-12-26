export const DAY_MS = 24 * 60 * 60 * 1000;

export function round2(n) {
  return Math.round(n * 100) / 100;
}

export function computeGstBreakdown(totalAmount, gstRate = 18, govtFeeAmount = 0) {
  const total = round2(Number(totalAmount));
  const govt = Math.min(total, Math.max(0, round2(Number(govtFeeAmount) || 0)));
  const schoolFeeAmount = round2(total - govt);
  const baseAmount = round2(schoolFeeAmount / (1 + gstRate / 100));
  const gstAmount = round2(schoolFeeAmount - baseAmount);
  const cgstAmount = round2(gstAmount / 2);
  const sgstAmount = round2(gstAmount - cgstAmount);
  return {
    totalAmount: total,
    govtFeeAmount: govt,
    schoolFeeAmount,
    baseAmount,
    gstRate,
    cgstAmount,
    sgstAmount,
    gstAmount,
  };
}

// India Motor Vehicles Act rules:
// - 30-day mandatory waiting period from LL issue date before applying for Permanent DL
// - 6-month validity from LL issue date
export function computeLicenceStatus(llIssuedDate, now = new Date()) {
  if (!llIssuedDate) {
    return {
      llIssuedDate: null,
      eligibleForPermanentAt: null,
      llExpiresAt: null,
      daysUntilEligible: null,
      daysUntilExpiry: null,
      state: 'not_issued',
    };
  }

  const issued = new Date(llIssuedDate);
  if (Number.isNaN(issued.getTime())) {
    return {
      llIssuedDate: null,
      eligibleForPermanentAt: null,
      llExpiresAt: null,
      daysUntilEligible: null,
      daysUntilExpiry: null,
      state: 'not_issued',
    };
  }

  const eligibleForPermanentAt = new Date(issued.getTime() + 30 * DAY_MS);
  const llExpiresAt = new Date(issued);
  llExpiresAt.setMonth(llExpiresAt.getMonth() + 6);

  const daysUntilEligible = Math.ceil((eligibleForPermanentAt.getTime() - now.getTime()) / DAY_MS);
  const daysUntilExpiry = Math.ceil((llExpiresAt.getTime() - now.getTime()) / DAY_MS);

  let state = 'eligible';
  if (daysUntilExpiry <= 0) state = 'expired';
  else if (daysUntilEligible > 0) state = 'waiting';
  else if (daysUntilExpiry <= 30) state = 'expiring_soon';

  return {
    llIssuedDate: issued.toISOString(),
    eligibleForPermanentAt: eligibleForPermanentAt.toISOString(),
    llExpiresAt: llExpiresAt.toISOString(),
    daysUntilEligible: Math.max(0, daysUntilEligible),
    daysUntilExpiry,
    state,
  };
}

export function attachLearnerExtras(learnerDoc) {
  if (!learnerDoc) return null;
  const obj = typeof learnerDoc.toObject === 'function' ? learnerDoc.toObject() : { ...learnerDoc };
  obj.licenceInfo = computeLicenceStatus(obj.llIssuedDate);
  obj.amountPaid = obj.amountPaid ?? (obj.feePaid ? obj.fee || 0 : 0);
  obj.balanceDue = Math.max(0, round2((obj.fee || 0) - obj.amountPaid));
  return obj;
}
