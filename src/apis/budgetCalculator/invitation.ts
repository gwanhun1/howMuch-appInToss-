import { parseExpenseAmount } from "./index";
import type { PlannedExpense } from "./type";

export function parseInvitation(text: string) {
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
  return { name: name ? `${name} ${event}` : event, type, amount };
}
