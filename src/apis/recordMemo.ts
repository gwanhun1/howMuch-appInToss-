import { parseExpenseAmount } from "./budgetCalculator";
import { parsePaidInvitation, readDate } from "./budgetCalculator/invitation";
import type { MoneyRecord, RecordType } from "@/types/record";

export type MemoFields = Partial<Pick<MoneyRecord, "name" | "amount" | "date" | "relation" | "type">>;

const events: [RecordType, RegExp][] = [
  ["축의금", /축의금|결혼식?|청첩장?|예식|신랑|신부|웨딩/g],
  ["조의금", /조의금|부의금|장례식?|부고|발인|빈소|상주|고인/g],
  ["돌잔치", /돌잔치|첫돌|첫\s*생일/g],
  ["용돈", /용돈|세뱃돈/g],
];

function unique<T>(values: T[]) {
  const set = new Set(values);
  return set.size === 1 ? values[0] : undefined;
}

export function parseRecordMemo(input: string): MemoFields {
  if (input.length > 3000) return {};
  const text = input.normalize("NFKC").trim()
    .replace(/(?<![\d-])(\d{2})([년./-]\s*\d{1,2}[월./-]\s*\d{1,2})(?![\d-])/g, "20$1$2");
  const fields: MemoFields = {};
  const date = readDate(text);
  if (date) fields.date = date;

  // Remove dates, phone/account numbers and unrelated prices before looking for gifts.
  let rest = text
    .replace(/\d{2,4}\s*[년./-]\s*\d{1,2}\s*[월./-]\s*\d{1,2}일?/g, " ")
    .replace(/(?:계좌(?:번호)?|전화(?:번호)?|연락처|식대|식비|입장료|잔액)\s*:?\s*[\d,.-]+\s*만?\s*원?/g, " ")
    .replace(/\d+(?:-\d+)+/g, " ");
  // A comma between fields is not a thousands separator.
  rest = rest.replace(/(?<!\d),|,(?!\d)/g, " ");
  const amounts: number[] = [];
  rest = rest.replace(/(?<![\d.,+-])(\d{1,3}(?:,\d{3})+|\d+)[ \t]*(만[ \t]*원?|원)?(?![\d.,-])/g,
    (match, digits: string, unit?: string) => {
      const number = digits.replaceAll(",", "");
      if (!unit && !digits.includes(",") && !/^[1-9]\d{4,6}$/.test(number)) return match;
      const amount = parseExpenseAmount(String(Number(number) * (unit?.startsWith("만") ? 10000 : 1)));
      if (amount) amounts.push(amount);
      return " ";
    });
  const amount = unique(amounts);
  if (amount) fields.amount = amount;

  const types: RecordType[] = [];
  for (const [type, pattern] of events) {
    rest = rest.replace(pattern, () => {
      types.push(type);
      return " ";
    });
  }
  const type = unique(types);
  if (type) fields.type = type;
  const relations = rest.match(/직장\s*동료|친구|가족|지인|직장|동료/g) ?? [];
  const relation = unique(relations.map(value => value.includes("동료") ? "동료" : value));
  if (relation) fields.relation = relation;
  const labeled = text.match(/(?:이름|보낸\s*사람|받은\s*사람)\s*[:=]?\s*([가-힣]{2,10})/)?.[1];
  const candidates = rest.split(/[^가-힣]+/)
    .map(word => word.replace(/(?:에게서|에게|한테서|한테|님|의)$/, ""))
    .filter(word => /^[가-힣]{2,4}$/.test(word) &&
      !/^(이름|금액|날짜|일자|관계|상황|행사|친구|가족|지인|직장|동료|직장동료|보냄|받음|송금|이체|전달|보낸|받은|입금|출금|메모|축하금|예정금액|계좌|식대)$/.test(word));
  const name = labeled ?? unique(candidates) ??
    (/신랑|신부|상주|고인|故/.test(text) ? parsePaidInvitation(text)?.name : undefined);
  if (name) fields.name = name;
  return fields;
}
