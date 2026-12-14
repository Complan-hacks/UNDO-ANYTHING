export interface UnloanResult {
  principal: number;
  emi: number;
  months: number;
  yearlyRatePercent: number;
  monthlyRatePercent: number;
  totalRepayment: number;
  totalInterest: number;
  iterations: number;
}

function computeEmi(principal: number, monthlyRate: number, months: number): number {
  if (monthlyRate <= 0) {
    return principal / months;
  }
  const factor = Math.pow(1 + monthlyRate, months);
  return (principal * monthlyRate * factor) / (factor - 1);
}

export function solveUnloanByBisection(params: {
  principal: number;
  emi: number;
  months: number;
}): UnloanResult {
  const { principal, emi, months } = params;

  if (!Number.isFinite(principal) || principal <= 0) {
    throw new Error("Loan amount must be greater than 0.");
  }
  if (!Number.isFinite(emi) || emi <= 0) {
    throw new Error("Monthly EMI must be greater than 0.");
  }
  if (!Number.isInteger(months) || months <= 0) {
    throw new Error("Term (months) must be a positive whole number.");
  }

  const zeroInterestEmi = principal / months;
  const totalRepayment = emi * months;
  const totalInterest = totalRepayment - principal;

  if (emi < zeroInterestEmi - 0.01) {
    throw new Error(
      `Total repayment (${totalRepayment.toFixed(2)}) is less than the loan amount (${principal.toFixed(2)}). Check EMI or months.`
    );
  }

  if (Math.abs(emi - zeroInterestEmi) <= 0.01) {
    return {
      principal,
      emi,
      months,
      yearlyRatePercent: 0,
      monthlyRatePercent: 0,
      totalRepayment,
      totalInterest: Math.max(0, totalInterest),
      iterations: 0,
    };
  }

  let low = 0;
  let high = 1.0; // 100% monthly rate upper start; expand if needed
  while (computeEmi(principal, high, months) < emi && high < 100) {
    high *= 2;
  }

  if (computeEmi(principal, high, months) < emi) {
    throw new Error("EMI is too high to solve within reasonable interest rates.");
  }

  let mid = 0;
  const iterations = 100;
  for (let i = 0; i < iterations; i++) {
    mid = (low + high) / 2;
    const guessEmi = computeEmi(principal, mid, months);
    if (guessEmi < emi) {
      low = mid;
    } else {
      high = mid;
    }
  }

  const monthlyRatePercent = mid * 100;
  const yearlyRatePercent = monthlyRatePercent * 12;

  return {
    principal,
    emi,
    months,
    yearlyRatePercent,
    monthlyRatePercent,
    totalRepayment,
    totalInterest,
    iterations,
  };
}
