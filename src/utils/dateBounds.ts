// 날짜 유효 범위: 오늘 기준 ±10년
export const getDateBounds = () => {
  const today = new Date();
  const minDate = new Date(today);
  minDate.setFullYear(today.getFullYear() - 10);
  const maxDate = new Date(today);
  maxDate.setFullYear(today.getFullYear() + 10);

  return {
    min: minDate.toISOString().split("T")[0],
    max: maxDate.toISOString().split("T")[0],
  };
};
