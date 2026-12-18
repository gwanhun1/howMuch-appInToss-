import { getDateBounds } from "@/utils/dateBounds";
import { parseExpenseAmount } from "./index";
import type { PlannedExpense } from "./type";

function readInvitation(text: string) {
  const compact = text.normalize("NFKC").replace(/\s/g, "");
  const funeral = /부고|장례|발인|빈소|조의금|부의금/.test(compact);
  const birthday = /돌잔치|첫돌|첫생일/.test(compact);
  const wedding = /결혼|청첩|예식|신랑|신부|웨딩|축의금/.test(compact);
  if (!funeral && !birthday && !wedding) return null;

  const type: PlannedExpense["type"] = funeral ? "조의금" : birthday ? "돌잔치" : "축의금";
  const event = funeral ? "장례식" : birthday ? "돌잔치" : "결혼식";
  const label = funeral ? /(?:고인|故|상주|고(?=[가-힣]{2,4}님))[:：]?([가-힣]{2,4}?)(?=님|씨|별세|상주|빈소|발인|[^가-힣]|$)/
    : birthday ? /([가-힣]{2,4}?)(?:의)?(?:첫돌|돌잔치|첫생일)/
    : /(?:신랑|신부)[:：]?([가-힣]{2,4}?)(?=님|군|양|신부|신랑|[^가-힣]|$)/;
  const name = text.split(/\r?\n/).map(line => line.replace(/\s/g, "").match(label)?.[1]).find(Boolean)
    ?? compact.match(label)?.[1] ??
    text.match(/(?:^|\s)([가-힣]{2,4})(?:의)?\s*(?:결혼식|장례식|[♥♡&])/m)?.[1]?.replace(/의$/, "");
  // Only accept explicitly labelled gifts. Invitations also contain meal prices and account numbers.
  const money = compact.match(/(?:축의금|조의금|부의금|축하금|예정금액)[:：]?([0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(만?)원/);
  const value = money && String(Number(money[1].replaceAll(",", "")) * (money[2] ? 10000 : 1));
  const amount = value && parseExpenseAmount(value) ? value : "";
  return { name, event, type, amount };
}

export function parseInvitation(text: string) {
  const result = readInvitation(text);
  if (!result) return null;
  const { name, event, type, amount } = result;
  return { name: name ? `${name} ${event}` : event, type, amount };
}

export function readDate(text: string) {
  const dates = new Set<string>();
  const { min, max } = getDateBounds();
  const pattern = /(?<!\d)(20\d{2})\s*[년./-]\s*(\d{1,2})\s*[월./-]\s*(\d{1,2})(?!\d)/g;
  for (const [, year, month, day] of text.matchAll(pattern)) {
    const date = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
    const parsed = new Date(date + "T00:00:00Z");
    if (date >= min && date <= max && !isNaN(parsed.getTime()) && parsed.toISOString().startsWith(date)) {
      dates.add(date);
    }
  }
  return dates.size === 1 ? [...dates][0] : undefined;
}

export function parsePaidInvitation(input: string) {
  const text = input.normalize("NFKC");
  const result = readInvitation(text);
  if (!result) return null;
  const { name, type, amount } = result;
  const date = readDate(text);
  const relation = text.match(/관계\s*:?\s*(친구|가족|지인|직장|동료)(?![가-힣])/)?.[1];
  return {
    type,
    ...(name && { name }),
    ...(date && { date }),
    ...(amount && { amount: Number(amount) }),
    ...(relation && { relation }),
  };
}
